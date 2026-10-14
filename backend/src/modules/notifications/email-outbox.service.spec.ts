jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

import { Sequelize } from 'sequelize-typescript';
import { EmailOutboxModel } from './models/email-outbox.model';
import { EmailNotificationService } from './email-notification.service';
import { EmailOutboxService } from './email-outbox.service';
import { ClaimedEmail } from './interface/email-outbox.interface';

describe('EmailOutboxService', () => {
  const outboxModel = { update: jest.fn() };
  const sequelize = { query: jest.fn() };
  const emailService = {
    isConfigured: jest.fn(),
    send: jest.fn(),
    logDeliveryFailure: jest.fn(),
  };
  let service: EmailOutboxService;

  beforeEach(() => {
    jest.resetAllMocks();
    emailService.isConfigured.mockReturnValue(true);
    emailService.send.mockResolvedValue(undefined);
    sequelize.query.mockResolvedValue([[], undefined]);
    service = new EmailOutboxService(
      outboxModel as unknown as typeof EmailOutboxModel,
      sequelize as unknown as Sequelize,
      emailService as unknown as EmailNotificationService,
    );
  });

  it('does not claim emails when SMTP is not configured', async () => {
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
    expect(outboxModel.update).toHaveBeenCalledWith(
      { sentAt: expect.any(Date), lockedAt: null, lastError: null },
      { where: { emailOutboxId: 23 } },
    );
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
    expect(outboxModel.update).toHaveBeenCalledWith(
      expect.objectContaining({
        attempts: 3,
        availableAt: expect.any(Date),
        lockedAt: null,
        lastError: 'x'.repeat(2000),
      }),
      { where: { emailOutboxId: 24 } },
    );
  });
});
