jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

import { Sequelize } from 'sequelize-typescript';
import { EmailOutboxModel } from './models/email-outbox.model';
import {
  EmailDeliveryError,
  EmailNotificationService,
} from './email-notification.service';
import { EmailOutboxService } from './email-outbox.service';
import { ClaimedEmail } from './interface/email-outbox.interface';

describe('EmailOutboxService', () => {
  type OutboxUpdate = {
    sentAt?: Date;
    attempts?: number;
    availableAt?: Date;
    lockedAt: null;
    lastError: string | null;
  };
  type OutboxUpdateCall = {
    values: OutboxUpdate;
    options: { where: { emailOutboxId: number } };
  };
  const updateCalls: OutboxUpdateCall[] = [];
  const outboxModel = {
    update: jest.fn(
      (values: OutboxUpdate, options: OutboxUpdateCall['options']) => {
        updateCalls.push({ values, options });
        return Promise.resolve(undefined);
      },
    ),
  };
  const sequelize = {
    query: jest.fn((...args: unknown[]): Promise<unknown> => {
      void args;
      return Promise.resolve([[], undefined]);
    }),
  };
  const emailService = {
    isConfigured: jest.fn(),
    send: jest.fn(),
    logDeliveryFailure: jest.fn(),
  };
  const settingsService = {
    isEmailNotificationEnabled: jest.fn(),
  };
  let service: EmailOutboxService;

  beforeEach(() => {
    jest.clearAllMocks();
    updateCalls.length = 0;
    emailService.isConfigured.mockReturnValue(true);
    emailService.send.mockResolvedValue(undefined);
    settingsService.isEmailNotificationEnabled.mockResolvedValue(true);
    sequelize.query.mockResolvedValue([[], undefined]);
    service = new EmailOutboxService(
      outboxModel as unknown as typeof EmailOutboxModel,
      sequelize as unknown as Sequelize,
      emailService as unknown as EmailNotificationService,
      settingsService as never,
    );
  });

  it('does not claim emails when email delivery is not configured', async () => {
    emailService.isConfigured.mockReturnValue(false);

    await service.dispatchBatch();

    expect(sequelize.query).not.toHaveBeenCalled();
  });

  it('sends each claimed message with a stable idempotency message ID', async () => {
    const email: ClaimedEmail = {
      email_outbox_id: 23,
      recipient_email: 'person@example.com',
      payload: {
        kind: 'activity',
        action: 'assigned',
        recipientName: 'Person',
        actorName: 'Taylor',
        entityName: 'FD-3',
        projectName: 'FlowDesk',
        projectId: 8,
        timestamp: '2026-01-01T00:00:00.000Z',
      },
      attempts: 0,
    };
    sequelize.query.mockResolvedValue([[email], undefined]);

    await service.dispatchBatch();

    expect(sequelize.query).toHaveBeenCalledWith(
      expect.stringContaining('FOR UPDATE SKIP LOCKED'),
      { replacements: { maxAttempts: 10 } },
    );
    expect(emailService.send).toHaveBeenCalledWith(
      'person@example.com',
      email.payload,
      '<flowdesk-outbox-23@flowdesk>',
    );
    const { values: sentUpdate, options: sentOptions } = updateCalls[0];
    expect(sentUpdate).toMatchObject({ lockedAt: null, lastError: null });
    expect(sentUpdate.sentAt).toBeInstanceOf(Date);
    expect(sentOptions).toEqual({ where: { emailOutboxId: 23 } });
  });

  it('records bounded error text and exponential retry state after delivery fails', async () => {
    const email: ClaimedEmail = {
      email_outbox_id: 24,
      recipient_email: 'person@example.com',
      payload: {
        kind: 'activity',
        action: 'updated',
        recipientName: 'Person',
        actorName: 'Taylor',
        entityName: 'FD-3',
        projectName: 'FlowDesk',
        projectId: 8,
        timestamp: '2026-01-01T00:00:00.000Z',
      },
      attempts: 2,
    };
    const error = new Error('x'.repeat(2100));
    sequelize.query.mockResolvedValue([[email], undefined]);
    emailService.send.mockRejectedValue(error);

    await service.dispatchBatch();

    expect(emailService.logDeliveryFailure).toHaveBeenCalledWith(24, error);
    const { values: retryUpdate, options: retryOptions } = updateCalls[0];
    expect(retryUpdate).toMatchObject({
      attempts: 3,
      lockedAt: null,
      lastError: 'x'.repeat(2000),
    });
    expect(retryUpdate.availableAt).toBeInstanceOf(Date);
    expect(retryOptions).toEqual({ where: { emailOutboxId: 24 } });
  });

  it('stops retrying permanent provider errors', async () => {
    const email: ClaimedEmail = {
      email_outbox_id: 25,
      recipient_email: 'person@example.com',
      payload: {
        kind: 'activity',
        action: 'updated',
        recipientName: 'Person',
        actorName: 'Taylor',
        entityName: 'FD-3',
        projectName: 'FlowDesk',
        projectId: 8,
        timestamp: '2026-01-01T00:00:00.000Z',
      },
      attempts: 2,
    };
    const error = new EmailDeliveryError(
      'Sendliberty rejected the request (category=authentication, status=401)',
      'authentication',
      false,
      401,
    );
    sequelize.query.mockResolvedValue([[email], undefined]);
    emailService.send.mockRejectedValue(error);

    await service.dispatchBatch();

    expect(updateCalls[0].values).toMatchObject({
      attempts: 10,
      lockedAt: null,
      lastError: error.message,
    });
  });

  it('honors provider Retry-After for rate-limited outbox deliveries', async () => {
    const email: ClaimedEmail = {
      email_outbox_id: 26,
      recipient_email: 'person@example.com',
      payload: {
        kind: 'activity',
        action: 'updated',
        recipientName: 'Person',
        actorName: 'Taylor',
        entityName: 'FD-3',
        projectName: 'FlowDesk',
        projectId: 8,
        timestamp: '2026-01-01T00:00:00.000Z',
      },
      attempts: 0,
    };
    const error = new EmailDeliveryError(
      'Sendliberty rejected the request (category=rate_limit, status=429)',
      'rate_limit',
      true,
      429,
      4000,
    );
    sequelize.query.mockResolvedValue([[email], undefined]);
    emailService.send.mockRejectedValue(error);

    const before = Date.now();
    await service.dispatchBatch();

    expect(updateCalls[0].values.attempts).toBe(1);
    expect(updateCalls[0].values.availableAt?.getTime()).toBeGreaterThanOrEqual(
      before + 4000,
    );
  });

  it('discards queued project email when its admin setting is disabled', async () => {
    const email: ClaimedEmail = {
      email_outbox_id: 27,
      recipient_email: 'person@example.com',
      payload: {
        kind: 'activity',
        action: 'removed',
        recipientName: 'Person',
        actorName: 'Taylor',
        entityName: 'Atlas',
        projectName: 'Atlas',
        projectId: 8,
        timestamp: '2026-01-01T00:00:00.000Z',
      },
      attempts: 0,
    };
    sequelize.query.mockResolvedValue([[email], undefined]);
    settingsService.isEmailNotificationEnabled.mockResolvedValue(false);

    await service.dispatchBatch();

    expect(settingsService.isEmailNotificationEnabled).toHaveBeenCalledWith(
      'project',
    );
    expect(emailService.send).not.toHaveBeenCalled();
    expect(updateCalls[0].values).toMatchObject({
      attempts: 10,
      lockedAt: null,
      lastError: 'Email notifications are disabled for the project category',
    });
  });
});
