jest.mock('bcrypt', () => ({ hash: jest.fn(), compare: jest.fn() }));

import { BadRequestException } from '@nestjs/common';
import { AuthProvider } from '@flowdesk/shared';
import { UnauthorizedException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'node:crypto';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { EmailNotificationService } from '../notifications/email-notification.service';
import { RolesService } from '../roles/roles.service';
import { UserModel } from '../users/models/user.model';
import { UsersService } from '../users/users.service';
import { PasswordResetToken } from './models/password-reset-token.model';
import { RefreshToken } from './models/refresh-token.model';

jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

import { AuthService } from './auth.service';

type AsyncFunctionMock<Arguments extends unknown[], Result> = ((
  ...args: Arguments
) => Promise<Result>) & { mockResolvedValue: (value: Result) => unknown };

const bcryptMock = {
  hash: bcrypt.hash as unknown as AsyncFunctionMock<
    Parameters<typeof bcrypt.hash>,
    string
  >,
  compare: bcrypt.compare as unknown as AsyncFunctionMock<
    Parameters<typeof bcrypt.compare>,
    boolean
  >,
};

function mockAsync() {
  return jest.fn((...args: unknown[]): Promise<unknown> => {
    void args;
    return Promise.resolve(undefined);
  });
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Expected a record argument');
  }
  return value as Record<string, unknown>;
}

describe('AuthService', () => {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } } as unknown as Transaction;
  const transactionRunner = jest.fn(
    (callback: (transaction: Transaction) => Promise<unknown>) =>
      callback(transaction),
  );
  const sequelize = {
    transaction: transactionRunner,
  } as unknown as Sequelize;
  const usersService = {
    findByEmail: mockAsync(),
    findByIdWithRoles: mockAsync(),
    createLocalUser: mockAsync(),
    findByGoogleId: mockAsync(),
    linkGoogleId: mockAsync(),
    createGoogleUser: mockAsync(),
  };
  const rolesService = {
    getDefaultRole: mockAsync(),
    getPermissionNamesForRoles: mockAsync(),
  };
  const jwtService = {
    sign: jest.fn((...args: unknown[]) => {
      void args;
      return 'signed-access-token';
    }),
  };
  const googleClient = { verifyIdToken: mockAsync() };
  const refreshTokenModel = {
    update: mockAsync(),
    create: mockAsync(),
    findOne: mockAsync(),
  };
  const passwordResetTokenModel = {
    create: mockAsync(),
    findOne: mockAsync(),
    update: mockAsync(),
  };
  const userModel = { findByPk: mockAsync() };
  const emailService = {
    isConfigured: jest.fn(() => true),
    sendPasswordReset: jest.fn(
      (
        ...args: [email: string, name: string, resetUrl: string]
      ): Promise<void> => {
        void args;
        return Promise.resolve();
      },
    ),
  };

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    bcryptMock.hash.mockResolvedValue('hashed-password');
    bcryptMock.compare.mockResolvedValue(true);
    usersService.findByGoogleId.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue(null);
    rolesService.getPermissionNamesForRoles.mockResolvedValue([]);
    refreshTokenModel.findOne.mockResolvedValue(null);
    emailService.sendPasswordReset.mockResolvedValue(undefined);
    passwordResetTokenModel.create.mockResolvedValue(undefined);
    passwordResetTokenModel.update.mockResolvedValue([1]);
    refreshTokenModel.update.mockResolvedValue([1]);
    transactionRunner.mockImplementation((callback) => callback(transaction));
    service = new AuthService(
      usersService as unknown as UsersService,
      rolesService as unknown as RolesService,
      jwtService as never,
      googleClient as never,
      refreshTokenModel as unknown as typeof RefreshToken,
      passwordResetTokenModel as unknown as typeof PasswordResetToken,
      userModel as unknown as typeof UserModel,
      sequelize,
      emailService as unknown as EmailNotificationService,
      {
        get: jest.fn(),
      } as never,
    );
  });

  function makeUser(overrides: Record<string, unknown> = {}) {
    return {
      userId: 7,
      email: 'jane@example.com',
      name: 'Jane',
      username: 'jane_doe',
      provider: AuthProvider.LOCAL,
      passwordHash: 'password-hash',
      isActive: true,
      roles: [{ name: 'member' }],
      ...overrides,
    };
  }

  it('registers a local user with a hashed password and safe profile', async () => {
    const user = makeUser();
    const role = { roleId: 2 };
    bcryptMock.hash.mockResolvedValue('new-hash');
    rolesService.getDefaultRole.mockResolvedValue(role);
    usersService.createLocalUser.mockResolvedValue(user);
    rolesService.getPermissionNamesForRoles.mockResolvedValue(['issues:view']);

    await expect(
      service.register({
        email: user.email,
        password: 'new-password',
        name: user.name,
        username: user.username,
      }),
    ).resolves.toEqual({
      userId: 7,
      email: user.email,
      name: user.name,
      username: user.username,
      provider: AuthProvider.LOCAL,
      roles: ['member'],
      permissions: ['issues:view'],
    });
    expect(usersService.createLocalUser).toHaveBeenCalledWith(
      user.email,
      'new-hash',
      user.name,
      user.username,
      role,
    );
  });

  it('uses the same unauthorized response for missing accounts and wrong passwords', async () => {
    usersService.findByEmail
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(makeUser());
    bcryptMock.compare.mockResolvedValue(false);

    await expect(
      service.validateUser('missing@example.com', 'pw'),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      service.validateUser('jane@example.com', 'wrong'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects disabled users even when they have a local password', async () => {
    usersService.findByEmail.mockResolvedValue(makeUser({ isActive: false }));

    await expect(
      service.validateUser('jane@example.com', 'pw'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('issues short-lived access claims and stores only a hashed refresh token', async () => {
    const user = makeUser();
    const before = Date.now();

    const result = await service.issueTokens(user as never);

    expect(result.accessToken).toBe('signed-access-token');
    expect(result.refreshToken).toMatch(/^[a-f0-9]{128}$/);
    expect(jwtService.sign).toHaveBeenCalledWith(
      { sub: 7, email: user.email, roles: ['member'] },
      { expiresIn: '15m' },
    );
    expect(refreshTokenModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 7,
        tokenHash: crypto
          .createHash('sha256')
          .update(result.refreshToken)
          .digest('hex'),
      }),
    );
    const saved = asRecord(refreshTokenModel.create.mock.calls[0]?.[0]);
    expect(saved.expiresAt).toBeInstanceOf(Date);
    if (!(saved.expiresAt instanceof Date)) {
      throw new Error('Expected the refresh token expiry to be a date');
    }
    expect(saved.expiresAt.getTime()).toBeGreaterThan(before);
  });

  it('rejects missing refresh tokens without a database lookup', async () => {
    await expect(service.refresh('')).rejects.toThrow(UnauthorizedException);
    expect(refreshTokenModel.findOne).not.toHaveBeenCalled();
  });

  it('revokes all active tokens when a previously rotated token is reused', async () => {
    refreshTokenModel.findOne.mockResolvedValue({ userId: 7, revoked: true });

    await expect(service.refresh('replayed-token')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(refreshTokenModel.update).toHaveBeenCalledWith(
      { revoked: true },
      { where: { userId: 7, revoked: false } },
    );
  });

  it('rotates a valid refresh token and revokes the consumed row', async () => {
    const tokenRow = {
      userId: 7,
      revoked: false,
      expiresAt: new Date(Date.now() + 60_000),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const user = makeUser();
    refreshTokenModel.findOne.mockResolvedValue(tokenRow);
    usersService.findByIdWithRoles.mockResolvedValue(user);

    const result = await service.refresh('valid-refresh-token');

    expect(tokenRow.revoked).toBe(true);
    expect(tokenRow.save).toHaveBeenCalledTimes(1);
    expect(result.accessToken).toBe('signed-access-token');
    expect(result.user.userId).toBe(7);
    expect(refreshTokenModel.create).toHaveBeenCalledTimes(1);
  });

  it('refuses to link an existing email when Google has not verified it', async () => {
    googleClient.verifyIdToken.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-1',
        email: 'jane@example.com',
        email_verified: false,
      }),
    });
    usersService.findByEmail.mockResolvedValue(makeUser());

    await expect(service.loginWithGoogle('id-token')).rejects.toThrow(
      ConflictException,
    );
    expect(usersService.linkGoogleId).not.toHaveBeenCalled();
  });

  it('creates a Google user when no matching Google ID or email exists', async () => {
    const user = makeUser({
      provider: AuthProvider.GOOGLE,
      passwordHash: null,
    });
    googleClient.verifyIdToken.mockResolvedValue({
      getPayload: () => ({
        sub: 'google-2',
        email: 'jane@example.com',
        email_verified: true,
        name: 'Jane Google',
      }),
    });
    rolesService.getDefaultRole.mockResolvedValue({ roleId: 2 });
    usersService.createGoogleUser.mockResolvedValue(user);

    await expect(service.loginWithGoogle('id-token')).resolves.toMatchObject({
      accessToken: 'signed-access-token',
      user: { userId: 7, provider: AuthProvider.GOOGLE },
    });
    expect(usersService.createGoogleUser).toHaveBeenCalledWith(
      'jane@example.com',
      'google-2',
      'Jane Google',
      { roleId: 2 },
    );
  });

  it('does not send mail for an unknown address', async () => {
    usersService.findByEmail.mockResolvedValue(null);

    await expect(
      service.requestPasswordReset('missing@example.com'),
    ).resolves.toBeUndefined();

    expect(emailService.sendPasswordReset).not.toHaveBeenCalled();
    expect(passwordResetTokenModel.create).not.toHaveBeenCalled();
  });

  it('does not send mail for a Google-only account', async () => {
    usersService.findByEmail.mockResolvedValue({
      userId: 8,
      email: 'google@example.com',
      name: 'Google User',
      provider: AuthProvider.GOOGLE,
      passwordHash: null,
    });

    await service.requestPasswordReset('google@example.com');

    expect(emailService.sendPasswordReset).not.toHaveBeenCalled();
    expect(passwordResetTokenModel.create).not.toHaveBeenCalled();
  });

  it('sends a hashed one-time token only to a local account', async () => {
    usersService.findByEmail.mockResolvedValue({
      userId: 7,
      email: 'jane@example.com',
      name: 'Jane',
      provider: AuthProvider.LOCAL,
      passwordHash: 'existing-hash',
    });

    await service.requestPasswordReset('jane@example.com');

    const [usedTokenUpdate, usedTokenOptions] =
      passwordResetTokenModel.update.mock.calls[0] ?? [];
    const usedTokenUpdateRecord = asRecord(usedTokenUpdate);
    expect(usedTokenUpdateRecord.usedAt).toBeInstanceOf(Date);
    expect(usedTokenOptions).toEqual({ where: { userId: 7, usedAt: null } });
    const savedToken = asRecord(
      passwordResetTokenModel.create.mock.calls[0]?.[0],
    );
    expect(typeof savedToken.tokenHash).toBe('string');
    expect(savedToken.expiresAt).toBeInstanceOf(Date);
    const [, , resetUrl] = emailService.sendPasswordReset.mock.calls[0];
    const rawToken = new URL(resetUrl).searchParams.get('token');

    expect(emailService.sendPasswordReset).toHaveBeenCalledWith(
      'jane@example.com',
      'Jane',
      expect.stringContaining('/auth/reset-password?token='),
    );
    expect(rawToken).toBeTruthy();
    expect(savedToken.tokenHash).toBe(
      crypto.createHash('sha256').update(rawToken!).digest('hex'),
    );
    if (!(savedToken.expiresAt instanceof Date)) {
      throw new Error('Expected the reset token expiry to be a date');
    }
    expect(savedToken.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('returns without awaiting SMTP and logs mail failures', async () => {
    usersService.findByEmail.mockResolvedValue({
      userId: 7,
      email: 'jane@example.com',
      name: 'Jane',
      provider: AuthProvider.LOCAL,
      passwordHash: 'existing-hash',
    });
    emailService.sendPasswordReset.mockRejectedValue(
      new Error('SMTP rejected message'),
    );

    await expect(
      service.requestPasswordReset('jane@example.com'),
    ).resolves.toBeUndefined();
    expect(emailService.sendPasswordReset).toHaveBeenCalledTimes(1);
    expect(passwordResetTokenModel.create).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid or expired token without changing a password', async () => {
    passwordResetTokenModel.findOne.mockResolvedValue(null);

    await expect(
      service.resetPassword('invalid-token', 'NewStrongPass123'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(userModel.findByPk).not.toHaveBeenCalled();
    expect(refreshTokenModel.update).not.toHaveBeenCalled();
  });

  it('changes the password, consumes reset tokens, and revokes sessions', async () => {
    const resetToken = {
      userId: 7,
      usedAt: null as Date | null,
      save: jest.fn().mockResolvedValue(undefined),
    };
    const user = {
      userId: 7,
      provider: AuthProvider.LOCAL,
      passwordHash: 'old-hash',
      save: jest.fn().mockResolvedValue(undefined),
    };
    passwordResetTokenModel.findOne.mockResolvedValue(resetToken);
    userModel.findByPk.mockResolvedValue(user);

    await service.resetPassword('valid-token', 'NewStrongPass123');

    expect(user.passwordHash).not.toBe('old-hash');
    expect(user.save).toHaveBeenCalledWith({ transaction });
    expect(resetToken.usedAt).toBeInstanceOf(Date);
    expect(resetToken.save).toHaveBeenCalledWith({ transaction });
    expect(refreshTokenModel.update).toHaveBeenCalledWith(
      { revoked: true },
      {
        where: { userId: 7, revoked: false },
        transaction,
      },
    );
  });
});
