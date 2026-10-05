import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { UserModel } from '../users/models/user.model';
import { EmailOutboxModel } from './models/email-outbox.model';
import { NotificationModel } from './models/notification.model';

jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

import { NotificationsService } from './notifications.service';

describe('NotificationsService activity emails', () => {
  const transaction = {} as Transaction;
  const recipient = {
    userId: 2,
    name: 'Taylor Member',
    email: 'taylor@example.com',
  };
  const actor = { userId: 1, name: 'Morgan Actor' };
  const userModel = {
    findByPk: jest.fn((userId: number) =>
      Promise.resolve(userId === recipient.userId ? recipient : actor),
    ),
  };
  const notificationModel = {
    create: jest.fn().mockResolvedValue({ notificationId: 91 }),
  };
  const emailOutboxModel = { create: jest.fn().mockResolvedValue(undefined) };
  const sequelize = {
    transaction: jest.fn(
      (callback: (activeTransaction: Transaction) => Promise<void>) =>
        callback(transaction),
    ),
  };
  const service = new NotificationsService(
    sequelize as unknown as Sequelize,
    userModel as unknown as typeof UserModel,
    notificationModel as unknown as typeof NotificationModel,
    emailOutboxModel as unknown as typeof EmailOutboxModel,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    notificationModel.create.mockResolvedValue({ notificationId: 91 });
    emailOutboxModel.create.mockResolvedValue(undefined);
    userModel.findByPk.mockImplementation((userId: number) =>
      Promise.resolve(userId === recipient.userId ? recipient : actor),
    );
  });

  it.each(['added', 'removed', 'assigned', 'mentioned', 'updated'] as const)(
    'creates an in-app notification and outbox email for %s',
    async (action) => {
      await service.notifyUser(2, 1, 'Activity happened', {
        projectId: 7,
        issueId:
          action === 'assigned' || action === 'mentioned' ? 123 : undefined,
        email: {
          action,
          projectName: 'Atlas',
          entityName:
            action === 'added' || action === 'removed' ? 'Atlas' : 'FD-123',
        },
      });

      expect(notificationModel.create).toHaveBeenCalledTimes(1);
      expect(emailOutboxModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          notificationId: 91,
          recipientEmail: recipient.email,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          payload: expect.objectContaining({
            kind: 'activity',
            action,
            recipientName: recipient.name,
            actorName: actor.name,
            projectId: 7,
          }),
        }),
        { transaction },
      );
      expect(sequelize.transaction).toHaveBeenCalledTimes(1);
    },
  );

  it('keeps the in-app notification when recipient email data is missing', async () => {
    userModel.findByPk.mockResolvedValueOnce({
      userId: 2,
      name: null,
      email: null,
    } as unknown as UserModel);

    await service.notifyUser(2, 1, 'You were added', {
      projectId: 7,
      email: { action: 'added', projectName: 'Atlas', entityName: 'Atlas' },
    });

    expect(notificationModel.create).toHaveBeenCalledTimes(1);
    expect(emailOutboxModel.create).not.toHaveBeenCalled();
  });

  it('does not notify or queue an email for the actor', async () => {
    await service.notifyUser(1, 1, 'Self action', {
      projectId: 7,
      email: { action: 'updated', projectName: 'Atlas', entityName: 'FD-123' },
    });

    expect(sequelize.transaction).not.toHaveBeenCalled();
    expect(notificationModel.create).not.toHaveBeenCalled();
    expect(emailOutboxModel.create).not.toHaveBeenCalled();
  });
});
