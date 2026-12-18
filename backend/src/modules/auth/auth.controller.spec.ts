jest.mock('./auth.service', () => ({ AuthService: class AuthService {} }));
jest.mock('./guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('./guards/permissions.guard', () => ({
  PermissionsGuard: class PermissionsGuard {},
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Response } from 'express';

describe('AuthController', () => {
  const authService = {
    register: jest.fn(),
    requestPasswordReset: jest.fn(),
    resetPassword: jest.fn(),
    login: jest.fn(),
    loginWithGoogle: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
  };
  let controller: AuthController;
  let response: { cookie: jest.Mock; clearCookie: jest.Mock };

  beforeEach(() => {
    jest.resetAllMocks();
    controller = new AuthController(
      authService as unknown as AuthService,
      {
        get: jest.fn(),
      } as never,
    );
    response = { cookie: jest.fn(), clearCookie: jest.fn() };
  });

  it('returns login data without exposing the refresh token and sets an HTTP-only cookie', async () => {
    authService.login.mockResolvedValue({
      accessToken: 'access',
      refreshToken: 'refresh',
      user: { userId: 7 },
    });

    await expect(
      controller.login(
        { email: 'member@example.com' } as never,
        response as never,
      ),
    ).resolves.toEqual({ accessToken: 'access', user: { userId: 7 } });
    expect(response.cookie).toHaveBeenCalledWith(
      'refreshToken',
      'refresh',
      expect.objectContaining({ httpOnly: true, path: '/', sameSite: 'lax' }),
    );
  });

  it('passes the refresh cookie to the service and rotates the cookie', async () => {
    authService.refresh.mockResolvedValue({
      accessToken: 'next-access',
      refreshToken: 'next-refresh',
      user: { userId: 7 },
    });

    await expect(
      controller.refresh(
        { cookies: { refreshToken: 'old-refresh' } } as never,
        response as never,
      ),
    ).resolves.toEqual({ accessToken: 'next-access', user: { userId: 7 } });
    expect(authService.refresh).toHaveBeenCalledWith('old-refresh');
    expect(response.cookie).toHaveBeenCalledWith(
      'refreshToken',
      'next-refresh',
      expect.any(Object),
    );
  });

  it('revokes a supplied refresh token and always clears the cookie on logout', async () => {
    await controller.logout(
      { cookies: { refreshToken: 'refresh' } } as never,
      response as never,
    );

    expect(authService.logout).toHaveBeenCalledWith('refresh');
    expect(response.clearCookie).toHaveBeenCalledWith('refreshToken', {
      path: '/',
    });
  });

  it('does not call logout when the refresh cookie is absent', async () => {
    await controller.logout({ cookies: {} } as never, response as never);

    expect(authService.logout).not.toHaveBeenCalled();
    expect(response.clearCookie).toHaveBeenCalledWith('refreshToken', {
      path: '/',
    });
  });
});
