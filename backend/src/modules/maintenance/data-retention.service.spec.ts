jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined,
}));
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_DAY_AT_3AM: '0 3 * * *' },
}));

import { Logger } from '@nestjs/common';
import { Op } from 'sequelize';
import { EmailOutboxModel } from '../notifications/models/email-outbox.model';
import { PasswordResetToken } from '../auth/models/password-reset-token.model';
import { RefreshToken } from '../auth/models/refresh-token.model';
import { DataRetentionService } from './data-retention.service';

describe('DataRetentionService', () => {
  const refreshTokenModel = { destroy: jest.fn() };
  const passwordResetTokenModel = { destroy: jest.fn() };
  const emailOutboxModel = { destroy: jest.fn() };
  let service: DataRetentionService;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-10-20T12:00:00.000Z'));
    jest.clearAllMocks();
    refreshTokenModel.destroy.mockResolvedValue(0);
    passwordResetTokenModel.destroy.mockResolvedValue(0);
    emailOutboxModel.destroy.mockResolvedValue(0);
    service = new DataRetentionService(
      refreshTokenModel as unknown as typeof RefreshToken,
      passwordResetTokenModel as unknown as typeof PasswordResetToken,
      emailOutboxModel as unknown as typeof EmailOutboxModel,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('only deletes revoked refresh tokens after the seven-day protection window', async () => {
    await service.onApplicationBootstrap();

    expect(refreshTokenModel.destroy).toHaveBeenCalledWith({
      where: {
        [Op.or]: [
          { expiresAt: { [Op.lt]: new Date('2026-10-20T12:00:00.000Z') } },
          {
            revoked: true,
            createdAt: { [Op.lt]: new Date('2026-10-13T12:00:00.000Z') },
          },
        ],
      },
    });
  });

  it('catches and logs model errors without rejecting the cleanup run', async () => {
    const error = new Error('database unavailable');
    const errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    refreshTokenModel.destroy.mockRejectedValue(error);

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();

    expect(errorLog).toHaveBeenCalledWith(
      'Failed to remove expired or old revoked refresh tokens.',
      error.stack,
    );
    errorLog.mockRestore();
  });

  it('targets only sent email rows older than thirty days', async () => {
    await service.onApplicationBootstrap();

    expect(emailOutboxModel.destroy).toHaveBeenCalledWith({
      where: { sentAt: { [Op.lt]: new Date('2026-09-20T12:00:00.000Z') } },
    });
  });
});
