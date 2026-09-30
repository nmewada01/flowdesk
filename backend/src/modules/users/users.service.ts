import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { UserModel } from './models/user.model';
import { Role } from '../roles/models/role.model';
import { AuthProvider } from '@flowdesk/shared';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(UserModel)
    private readonly userModel: typeof UserModel,
  ) {}

  async findByEmail(email: string): Promise<UserModel | null> {
    this.logger.log(`UsersService::findByEmail::Initiated :: ${email}`);

    try {
      const user = await this.userModel.findOne({
        where: { email: email.toLowerCase() },
        include: [Role],
      });

      this.logger.log(`UsersService::findByEmail::Completed :: ${email}`);

      return user;
    } catch (error) {
      this.logger.error(`UsersService::findByEmail::Error :: ${email}`, error);
      throw error;
    }
  }

  async findByIdWithRoles(userId: number): Promise<UserModel | null> {
    this.logger.log(`UsersService::findByIdWithRoles::Initiated :: ${userId}`);

    try {
      const user = await this.userModel.findByPk(userId, {
        include: [Role],
      });

      this.logger.log(
        `UsersService::findByIdWithRoles::Completed :: ${userId}`,
      );

      return user;
    } catch (error) {
      this.logger.error(
        `UsersService::findByIdWithRoles::Error :: ${userId}`,
        error,
      );
      throw error;
    }
  }

  async createLocalUser(
    email: string,
    passwordHash: string,
    name: string,
    username: string,
    defaultRole: Role,
  ): Promise<UserModel> {
    this.logger.log(`UsersService::createLocalUser::Initiated :: ${email}`);

    try {
      const normalizedEmail = email.toLowerCase();

      const existing = await this.findByEmail(normalizedEmail);

      if (existing) {
        this.logger.error(
          `UsersService::createLocalUser::Error :: Account already exists :: ${email}`,
        );

        throw new ConflictException(
          'An account with this email already exists',
        );
      }

      const normalizedUsername = username.toLowerCase();
      const existingUsername = await this.userModel.findOne({
        where: { username: normalizedUsername },
      });
      if (existingUsername) {
        throw new ConflictException('This username is already taken');
      }

      const user = await this.userModel.create({
        email: normalizedEmail,
        passwordHash,
        name,
        username: normalizedUsername,
        provider: AuthProvider.LOCAL,
      } as UserModel);

      await user.$add('roles', defaultRole);

      const createdUser = await this.findByIdWithRoles(user.userId);

      this.logger.log(`UsersService::createLocalUser::Completed :: ${email}`);

      return createdUser as UserModel;
    } catch (error) {
      this.logger.error(
        `UsersService::createLocalUser::Error :: ${email}`,
        error,
      );
      throw error;
    }
  }

  async findByGoogleId(googleId: string): Promise<UserModel | null> {
    this.logger.log(`UsersService::findByGoogleId::Initiated :: ${googleId}`);

    try {
      const user = await this.userModel.findOne({
        where: { googleId },
        include: [Role],
      });

      this.logger.log(`UsersService::findByGoogleId::Completed :: ${googleId}`);

      return user;
    } catch (error) {
      this.logger.error(
        `UsersService::findByGoogleId::Error :: ${googleId}`,
        error,
      );
      throw error;
    }
  }

  async createGoogleUser(
    email: string,
    googleId: string,
    name: string,
    defaultRole: Role,
  ): Promise<UserModel> {
    this.logger.log(`UsersService::createGoogleUser::Initiated :: ${email}`);

    try {
      const user = await this.userModel.create({
        email: email.toLowerCase(),
        googleId,
        name,
        username: await this.generateUsername(email),
        provider: AuthProvider.GOOGLE,
      } as UserModel);

      await user.$add('roles', defaultRole);

      const createdUser = await this.findByIdWithRoles(user.userId);

      this.logger.log(`UsersService::createGoogleUser::Completed :: ${email}`);

      return createdUser as UserModel;
    } catch (error) {
      this.logger.error(
        `UsersService::createGoogleUser::Error :: ${email}`,
        error,
      );
      throw error;
    }
  }

  private async generateUsername(email: string): Promise<string> {
    let base = email
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');
    while (base.startsWith('_')) base = base.slice(1);
    while (base.endsWith('_')) base = base.slice(0, -1);
    if (!base) base = 'user';
    const normalizedBase = base.length < 3 ? `${base}_user` : base;

    for (let suffix = 0; ; suffix += 1) {
      const candidate =
        suffix === 0
          ? normalizedBase.slice(0, 30)
          : `${normalizedBase.slice(0, 29 - String(suffix).length)}_${suffix}`;
      const existing = await this.userModel.findOne({
        where: { username: candidate },
      });
      if (!existing) return candidate;
    }
  }

  async linkGoogleId(user: UserModel, googleId: string): Promise<UserModel> {
    this.logger.log(`UsersService::linkGoogleId::Initiated :: ${user.userId}`);

    try {
      user.googleId = googleId;

      await user.save();

      const updatedUser = await this.findByIdWithRoles(user.userId);

      this.logger.log(
        `UsersService::linkGoogleId::Completed :: ${user.userId}`,
      );

      return updatedUser as UserModel;
    } catch (error) {
      this.logger.error(
        `UsersService::linkGoogleId::Error :: ${user.userId}`,
        error,
      );
      throw error;
    }
  }
}
