import { Module } from '@nestjs/common';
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

@Module({
  imports: [
    UsersModule,
    RolesModule,
    PassportModule,
    SequelizeModule.forFeature([RefreshToken]),
    JwtModule.register({ secret: process.env.JWT_SECRET }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    PermissionsGuard,
    {
      provide: 'GOOGLE_CLIENT',
      useFactory: () =>
        new OAuth2Client(
          process.env.GOOGLE_CLIENT_ID,
          process.env.GOOGLE_CLIENT_SECRET,
        ),
    },
  ],
  exports: [PermissionsGuard, JwtModule],
})
export class AuthModule {}
