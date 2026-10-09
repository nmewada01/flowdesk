import { BadRequestException } from '@nestjs/common';
import { AuthProvider } from '@flowdesk/shared';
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
jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

import { AuthService } from './auth.service';

describe('AuthService password reset', () => {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } } as unknown as Transaction;
  const transactionRunner = jest.fn(
    (callback: (transaction: Transaction) => Promise<unknown>) =>
      callback(transaction),
  );
  const sequelize = {
    transaction: transactionRunner,
  } as unknown as Sequelize;
  const usersService = { findByEmail: jest.fn() };
  const rolesService = {} as RolesService;
  const jwtService = {} as never;
  const googleClient = {} as never;
  const refreshTokenModel = { update: jest.fn() };
  const passwordResetTokenModel = {
    create: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
  };
  const userModel = { findByPk: jest.fn() };
  const emailService = {
    isConfigured: jest.fn(),
    sendPasswordReset: jest.fn(),
  };

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    emailService.isConfigured.mockReturnValue(true);
    emailService.sendPasswordReset.mockResolvedValue(undefined);
    passwordResetTokenModel.create.mockResolvedValue(undefined);
    passwordResetTokenModel.update.mockResolvedValue([1]);
    refreshTokenModel.update.mockResolvedValue([1]);
    transactionRunner.mockImplementation((callback) => callback(transaction));
    service = new AuthService(
      usersService as unknown as UsersService,
      rolesService,
      jwtService,
      googleClient,
      refreshTokenModel as unknown as typeof RefreshToken,
      passwordResetTokenModel as unknown as typeof PasswordResetToken,
      userModel as unknown as typeof UserModel,
      sequelize,
      emailService as unknown as EmailNotificationService,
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

    expect(passwordResetTokenModel.update).toHaveBeenCalledWith(
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      { usedAt: expect.any(Date) },
      { where: { userId: 7, usedAt: null } },
    );
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const savedToken = passwordResetTokenModel.create.mock.calls[0][0] as {
      tokenHash: string;
      expiresAt: Date;
    };
    const [, , resetUrl] = emailService.sendPasswordReset.mock.calls[0] as [
      string,
      string,
      string,
    ];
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
