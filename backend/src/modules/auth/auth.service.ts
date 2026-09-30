import { IAuthResult, ITokens, IUserProfile } from '@flowdesk/shared';
import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import * as bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import * as crypto from 'node:crypto';
import { RolesService } from '../roles/roles.service';
import { UserModel } from '../users/models/user.model';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './dto/identify.dto';
import { RefreshToken } from './models/refresh-token.model';

const BCRYPT_SALT_ROUNDS = 12;
const REFRESH_TOKEN_TTL_DAYS = 30;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly rolesService: RolesService,
    private readonly jwtService: JwtService,
    @Inject('GOOGLE_CLIENT')
    private readonly googleClient: OAuth2Client,
    @InjectModel(RefreshToken)
    private readonly refreshTokenModel: typeof RefreshToken,
  ) {}

  async register(dto: RegisterDto): Promise<IUserProfile> {
    this.logger.log(`AuthService::register::Initiated :: ${dto.email}`);

    try {
      const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

      const defaultRole = await this.rolesService.getDefaultRole();

      const user = await this.usersService.createLocalUser(
        dto.email,
        passwordHash,
        dto.name,
        dto.username,
        defaultRole,
      );

      const safeUser = await this.buildUserProfile(user);

      this.logger.log(`AuthService::register::Completed :: ${dto.email}`);

      return safeUser;
    } catch (error) {
      this.logger.error(`AuthService::register::Error :: ${dto.email}`, error);
      throw error;
    }
  }

  async validateUser(email: string, password: string): Promise<UserModel> {
    this.logger.log(`AuthService::validateUser::Initiated :: ${email}`);

    try {
      const user = await this.usersService.findByEmail(email);

      // Same error for "no such user" and "wrong password" — don't let an
      // attacker use this endpoint to discover which emails are registered.
      if (!user?.passwordHash) {
        throw new UnauthorizedException('Invalid email or password');
      }

      const matches = await bcrypt.compare(password, user.passwordHash);

      if (!matches) {
        throw new UnauthorizedException('Invalid email or password');
      }

      this.logger.log(`AuthService::validateUser::Completed :: ${email}`);

      return user;
    } catch (error) {
      this.logger.error(`AuthService::validateUser::Error :: ${email}`, error);
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<IAuthResult> {
    this.logger.log(`AuthService::login::Initiated :: ${dto.email}`);

    try {
      const user = await this.validateUser(dto.email, dto.password);

      const tokens = await this.issueTokens(user);

      const response = {
        ...tokens,
        user: await this.buildUserProfile(user),
      };

      this.logger.log(`AuthService::login::Completed :: ${dto.email}`);

      return response;
    } catch (error) {
      this.logger.error(`AuthService::login::Error :: ${dto.email}`, error);
      throw error;
    }
  }

  async refresh(rawRefreshToken: string): Promise<IAuthResult> {
    this.logger.log('AuthService::refresh::Initiated');

    try {
      if (!rawRefreshToken) {
        throw new UnauthorizedException('No refresh token provided');
      }
      const tokenHash = this.hashToken(rawRefreshToken);

      const tokenRow = await this.refreshTokenModel.findOne({
        where: { tokenHash },
      });

      if (!tokenRow) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      if (tokenRow.revoked) {
        // This token was already rotated out once. Seeing it again means
        // either a race condition on the client, or someone replaying a
        // stolen token. Treat it as compromised and revoke every refresh
        // token belonging to this user.
        await this.refreshTokenModel.update(
          { revoked: true },
          {
            where: {
              userId: tokenRow.userId,
              revoked: false,
            },
          },
        );

        throw new UnauthorizedException(
          'Refresh token reuse detected — please log in again',
        );
      }

      if (tokenRow.expiresAt.getTime() < Date.now()) {
        throw new UnauthorizedException('Refresh token expired');
      }

      const user = await this.usersService.findByIdWithRoles(tokenRow.userId);

      if (!user) {
        throw new UnauthorizedException('User no longer exists');
      }

      // Rotation: this token is now spent.
      tokenRow.revoked = true;

      await tokenRow.save();

      const tokens: ITokens = await this.issueTokens(user);

      this.logger.log(`AuthService::refresh::Completed :: ${tokenRow.userId}`);

      return { ...tokens, user: await this.buildUserProfile(user) };
    } catch (error) {
      this.logger.error('AuthService::refresh::Error', error);
      throw error;
    }
  }

  async logout(rawRefreshToken: string): Promise<boolean> {
    this.logger.log('AuthService::logout::Initiated');

    try {
      const tokenHash = this.hashToken(rawRefreshToken);

      // Same outcome whether the token existed or not — don't let this
      // endpoint be used to probe which refresh tokens are valid.
      await this.refreshTokenModel.update(
        { revoked: true },
        { where: { tokenHash } },
      );

      this.logger.log('AuthService::logout::Completed');

      return true;
    } catch (error) {
      this.logger.error('AuthService::logout::Error', error);
      throw error;
    }
  }

  async issueTokens(user: UserModel): Promise<ITokens> {
    this.logger.log(`AuthService::issueTokens::Initiated :: ${user.userId}`);

    try {
      const roleNames = (user.roles ?? []).map((role) => role.name);

      const accessToken: string = this.jwtService.sign(
        {
          sub: user.userId,
          email: user.email,
          roles: roleNames,
        },
        {
          expiresIn: '15m',
        },
      );

      const rawRefreshToken: string = crypto.randomBytes(64).toString('hex');

      const tokenHash = this.hashToken(rawRefreshToken);

      const expiresAt = new Date(
        Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
      );

      await this.refreshTokenModel.create({
        userId: user.userId,
        tokenHash,
        expiresAt,
      });

      this.logger.log(`AuthService::issueTokens::Completed :: ${user.userId}`);

      return {
        accessToken: accessToken,
        refreshToken: rawRefreshToken,
      };
    } catch (error) {
      this.logger.error(
        `AuthService::issueTokens::Error :: ${user.userId}`,
        error,
      );
      throw error;
    }
  }

  // private toSafeUser(user: UserModel): IUserProfile {
  //   return {
  //     userId: user.userId,
  //     email: user.email,
  //     name: user.name,
  //     provider: user.provider,
  //     roles: (user.roles ?? []).map((role) => role.name),
  //   };
  // }
  private async buildUserProfile(user: UserModel): Promise<IUserProfile> {
    const roles = (user.roles ?? []).map((role) => role.name);
    return {
      userId: user.userId,
      email: user.email,
      name: user.name,
      username: user.username,
      provider: user.provider,
      roles,
      permissions: await this.rolesService.getPermissionNamesForRoles(roles),
    };
  }

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  async loginWithGoogle(idToken: string): Promise<IAuthResult> {
    this.logger.log('AuthService::loginWithGoogle::Initiated');

    try {
      const payload = await this.verifyGoogleIdToken(idToken);

      let user = await this.usersService.findByGoogleId(payload.sub);

      if (!user) {
        const existingByEmail = await this.usersService.findByEmail(
          payload.email!,
        );

        if (existingByEmail) {
          // An account with this email already exists.
          //
          // NEVER link accounts simply because the email string matches.
          // Only auto-link when Google itself confirms that the email
          // has been verified.
          if (!payload.email_verified) {
            throw new ConflictException(
              'An account with this email already exists. Please log in with your password instead.',
            );
          }

          user = await this.usersService.linkGoogleId(
            existingByEmail,
            payload.sub,
          );
        } else {
          const defaultRole = await this.rolesService.getDefaultRole();

          user = await this.usersService.createGoogleUser(
            payload.email!,
            payload.sub,
            payload.name ?? payload.email!,
            defaultRole,
          );
        }
      }

      const tokens = await this.issueTokens(user);

      const response = {
        ...tokens,
        user: await this.buildUserProfile(user),
      };

      this.logger.log(
        `AuthService::loginWithGoogle::Completed :: ${user.userId}`,
      );

      return response;
    } catch (error) {
      this.logger.error('AuthService::loginWithGoogle::Error', error);
      throw error;
    }
  }

  private async verifyGoogleIdToken(idToken: string) {
    this.logger.log('AuthService::verifyGoogleIdToken::Initiated');

    try {
      // verifyIdToken:
      // 1. Verifies Google's JWT signature.
      // 2. Fetches Google's public keys when necessary.
      // 3. Verifies the token audience matches our client ID.
      // 4. Verifies the token has not expired.
      //
      // We never trust a bare email supplied by the frontend.
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();

      if (!payload?.email || !payload?.sub) {
        throw new UnauthorizedException('Invalid Google token');
      }

      this.logger.log('AuthService::verifyGoogleIdToken::Completed');

      return payload;
    } catch (error) {
      this.logger.error('AuthService::verifyGoogleIdToken::Error', error);
      throw error;
    }
  }
}
