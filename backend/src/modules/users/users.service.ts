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

      const user = await this.userModel.create({
        email: normalizedEmail,
        passwordHash,
        name,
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
