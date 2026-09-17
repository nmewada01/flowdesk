import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserResponseDto } from '../users/dto/user.dto';
import { AuthService } from './auth.service';
import { RequirePermissions } from './decorators/permissions.decorator';
import { GoogleLoginDto, LoginDto, RegisterDto } from './dto/identify.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { ApiNotFoundResponse, ApiOkResponse } from '@nestjs/swagger';
import { IAuthResponse, IUserProfile } from '@flowdesk/shared';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiNotFoundResponse({ description: 'No Match Found' })
  @ApiOkResponse({ type: RegisterDto })
  @Post('register')
  async register(@Body() dto: RegisterDto): Promise<IUserProfile> {
    return await this.authService.register(dto);
  }

  @ApiNotFoundResponse({ description: 'No Match Found' })
  @ApiOkResponse({ type: LoginDto })
  @Post('login')
  async login(@Body() dto: LoginDto): Promise<IAuthResponse> {
    return await this.authService.login(dto);
  }

  // No JwtAuthGuard here on purpose — the access token may well be expired
  // (that's the whole reason the client is calling this). Identity is
  // proven by possession of a valid refresh token instead.
  @ApiNotFoundResponse({ description: 'No Match Found' })
  @ApiOkResponse({ type: RefreshTokenDto })
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiNotFoundResponse({ description: 'No Match Found' })
  @ApiOkResponse({ type: RefreshTokenDto })
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Body() dto: RefreshTokenDto): Promise<boolean> {
    return await this.authService.logout(dto.refreshToken);
  }

  @ApiNotFoundResponse({ description: 'No Match Found' })
  @ApiOkResponse({ type: UserResponseDto })
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('users:manage')
  @Get('admin-only')
  adminOnly(@Req() req: UserResponseDto) {
    return {
      message: `Hello ${req.email}, you have users:manage`,
      user: req,
    };
  }

  @ApiNotFoundResponse({ description: 'No Match Found' })
  @ApiOkResponse({ type: GoogleLoginDto })
  @Post('google')
  async google(@Body() dto: GoogleLoginDto): Promise<IAuthResponse> {
    return await this.authService.loginWithGoogle(dto.idToken);
  }
}
