import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PermissionsGuard } from './guards/permissions.guard';
import { RefreshToken } from './models/refresh-token.model';
import { UsersModule } from '../users/users.module';
import { RolesModule } from '../roles/roles.module';
import { JwtStrategy } from './strategies/jwt.strategies';
import { OAuth2Client } from 'google-auth-library';
import { PasswordResetToken } from './models/password-reset-token.model';
import { UserModel } from '../users/models/user.model';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    UsersModule,
    RolesModule,
    NotificationsModule,
    PassportModule,
    SequelizeModule.forFeature([RefreshToken, PasswordResetToken, UserModel]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    PermissionsGuard,
    {
      provide: 'GOOGLE_CLIENT',
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        new OAuth2Client(configService.getOrThrow<string>('GOOGLE_CLIENT_ID')),
    },
  ],
  exports: [PermissionsGuard, JwtModule],
})
export class AuthModule {}
