import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { UserModel } from '../users/models/user.model';
import { EmailOutboxModel } from './models/email-outbox.model';
import { NotificationModel } from './models/notification.model';
import { SettingsService } from '../settings/settings.service';
import { ForbiddenException } from '@nestjs/common';

jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

import { NotificationsService } from './notifications.service';

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Expected a record argument');
  }
  return value as Record<string, unknown>;
}

describe('NotificationsService activity emails', () => {
  const afterCommitCallbacks: Array<() => void> = [];
  const afterCommit = jest.fn((callback: () => void) => {
    afterCommitCallbacks.push(callback);
    return transaction;
  });
  const transaction = {
    afterCommit,
  } as unknown as Transaction;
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
    findAll: jest.fn(),
    count: jest.fn(),
    findByPk: jest.fn(),
    update: jest.fn(),
  };
  const emailOutboxCalls: Array<{ values: unknown; options: unknown }> = [];
  const emailOutboxModel = {
    create: jest.fn((values: unknown, options: unknown) => {
      emailOutboxCalls.push({ values, options });
      return Promise.resolve(undefined);
    }),
  };
  const settingsService = { isEmailNotificationEnabled: jest.fn() };
  const notificationRealtimeEvents = {
    publishUnreadCountChanged: jest.fn(),
  };
  const sequelize = {
    transaction: jest.fn(
      async (callback: (activeTransaction: Transaction) => Promise<void>) => {
        await callback(transaction);
        afterCommitCallbacks.splice(0).forEach((publish) => publish());
      },
    ),
  };
  const service = new NotificationsService(
    sequelize as unknown as Sequelize,
    userModel as unknown as typeof UserModel,
    notificationModel as unknown as typeof NotificationModel,
    emailOutboxModel as unknown as typeof EmailOutboxModel,
    settingsService as unknown as SettingsService,
    notificationRealtimeEvents as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    emailOutboxCalls.length = 0;
    afterCommitCallbacks.length = 0;
    notificationModel.create.mockResolvedValue({ notificationId: 91 });
    settingsService.isEmailNotificationEnabled.mockResolvedValue(true);
    userModel.findByPk.mockImplementation((userId: number) =>
      Promise.resolve(userId === recipient.userId ? recipient : actor),
    );
  });

  it.each([
    ['added', 'project'],
    ['removed', 'project'],
    ['assigned', 'assignment'],
    ['mentioned', 'issue'],
    ['updated', 'issue'],
  ] as const)(
    'creates an in-app notification and outbox email for %s when %s email is enabled',
    async (action, emailCategory) => {
      await service.notifyUser(2, 1, 'Activity happened', {
        projectId: 7,
        issueId:
          action === 'assigned' || action === 'mentioned' ? 123 : undefined,
        email: {
          category: emailCategory,
          action,
          projectName: 'Atlas',
          entityName:
            action === 'added' || action === 'removed' ? 'Atlas' : 'FD-123',
        },
      });

      expect(notificationModel.create).toHaveBeenCalledTimes(1);
      const emailOutboxValues = asRecord(emailOutboxCalls[0].values);
      const emailPayload = asRecord(emailOutboxValues.payload);
      expect(emailOutboxValues).toMatchObject({
        notificationId: 91,
        recipientEmail: recipient.email,
      });
      expect(emailPayload).toMatchObject({
        kind: 'activity',
        emailCategory,
        action,
        recipientName: recipient.name,
        actorName: actor.name,
        projectId: 7,
      });
      expect(emailOutboxCalls[0].options).toEqual({ transaction });
      expect(settingsService.isEmailNotificationEnabled).toHaveBeenCalledWith(
        emailCategory,
      );
      expect(
        notificationRealtimeEvents.publishUnreadCountChanged,
      ).toHaveBeenCalledWith(2);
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
      email: {
        category: 'project',
        action: 'added',
        projectName: 'Atlas',
        entityName: 'Atlas',
      },
    });

    expect(notificationModel.create).toHaveBeenCalledTimes(1);
    expect(emailOutboxModel.create).not.toHaveBeenCalled();
  });

  it.each([
    ['added', 'project'],
    ['assigned', 'assignment'],
    ['updated', 'issue'],
  ] as const)(
    'keeps the in-app activity notification when %s email is disabled',
    async (action, emailCategory) => {
      settingsService.isEmailNotificationEnabled.mockResolvedValue(false);

      await service.notifyUser(2, 1, 'Activity happened', {
        projectId: 7,
        email: {
          category: emailCategory,
          action,
          projectName: 'Atlas',
          entityName: 'FD-123',
        },
      });

      expect(notificationModel.create).toHaveBeenCalledTimes(1);
      expect(emailOutboxModel.create).not.toHaveBeenCalled();
      expect(settingsService.isEmailNotificationEnabled).toHaveBeenCalledWith(
        emailCategory,
      );
      expect(
        notificationRealtimeEvents.publishUnreadCountChanged,
      ).toHaveBeenCalledWith(2);
    },
  );

  it('does not notify or queue an email for the actor', async () => {
    await service.notifyUser(1, 1, 'Self action', {
      projectId: 7,
      email: {
        category: 'issue',
        action: 'updated',
        projectName: 'Atlas',
        entityName: 'FD-123',
      },
    });

    expect(sequelize.transaction).not.toHaveBeenCalled();
    expect(notificationModel.create).not.toHaveBeenCalled();
    expect(emailOutboxModel.create).not.toHaveBeenCalled();
  });

  it('creates in-app comment notifications without email when comment email is disabled', async () => {
    settingsService.isEmailNotificationEnabled.mockResolvedValue(false);
    const event = {
      actorId: 1,
      actorName: 'Morgan Actor',
      projectId: 7,
      issue: { issueId: 12, issueKey: 'FD-12', title: 'Review', reporterId: 2 },
      comment: {
        commentId: 91,
        body: 'Thanks',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      parentComment: null,
      mentionedUsers: [],
      recipients: [
        {
          userId: 2,
          name: 'Taylor Member',
          email: 'taylor@example.com',
          type: 'comment_created',
        },
      ],
    };

    await service.createCommentNotifications(event as never, transaction);

    expect(notificationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: 2,
        message: 'Morgan Actor commented on your issue FD-12',
        commentId: 91,
      }),
      { transaction },
    );
    expect(emailOutboxModel.create).not.toHaveBeenCalled();
    expect(afterCommit).toHaveBeenCalledTimes(1);
    afterCommitCallbacks.splice(0).forEach((publish) => publish());
    expect(
      notificationRealtimeEvents.publishUnreadCountChanged,
    ).toHaveBeenCalledWith(2);
  });

  it('creates comment email payloads with mention names and reporter-specific content', async () => {
    const event = {
      actorId: 1,
      actorName: 'Morgan Actor',
      projectId: 7,
      issue: { issueId: 12, issueKey: 'FD-12', title: 'Review', reporterId: 2 },
      comment: {
        commentId: 91,
        body: 'Please see @taylor',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      parentComment: { body: 'Original question' },
      mentionedUsers: [{ username: 'Taylor', name: 'Taylor Member' }],
      recipients: [
        {
          userId: 2,
          name: 'Taylor Member',
          email: 'taylor@example.com',
          type: 'user_mentioned',
        },
      ],
    };

    await service.createCommentNotifications(event as never, transaction);

    expect(notificationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'user_mentioned',
        message: 'Morgan Actor mentioned you in a comment on FD-12',
      }),
      { transaction },
    );
    const emailOutboxValues = asRecord(emailOutboxCalls[0].values);
    const emailPayload = asRecord(emailOutboxValues.payload);
    expect(emailOutboxValues.recipientEmail).toBe('taylor@example.com');
    expect(emailPayload).toMatchObject({
      issueTitle: 'Review',
      parentCommentContent: 'Original question',
      mentionNames: { taylor: 'Taylor Member' },
      isIssueReporter: true,
    });
    expect(emailOutboxCalls[0].options).toEqual({ transaction });
  });

  it('maps recent notifications and unread counts for one user', async () => {
    const createdAt = new Date('2026-01-02T00:00:00.000Z');
    notificationModel.findAll.mockResolvedValue([
      {
        notificationId: 5,
        message: 'You were mentioned',
        type: 'user_mentioned',
        actor: { name: 'Morgan' },
        isRead: false,
        createdAt,
        projectId: 7,
        issueId: 12,
        commentId: 91,
      },
    ]);
    notificationModel.count.mockResolvedValue(1);

    await expect(service.findRecentForUser(2)).resolves.toEqual([
      {
        notificationId: 5,
        message: 'You were mentioned',
        type: 'user_mentioned',
        actorName: 'Morgan',
        isRead: false,
        timestamp: createdAt.toISOString(),
        projectId: 7,
        issueId: 12,
        commentId: 91,
      },
    ]);
    await expect(service.getUnreadCount(2)).resolves.toBe(1);
    expect(notificationModel.count).toHaveBeenCalledWith({
      where: { recipientId: 2, isRead: false },
    });
  });

  it('allows only the recipient to mark a notification as read', async () => {
    const notification = {
      recipientId: 2,
      isRead: false,
      save: jest.fn().mockResolvedValue(undefined),
    };
    notificationModel.findByPk
      .mockResolvedValueOnce(notification)
      .mockResolvedValueOnce({ recipientId: 3 });

    await service.markAsRead(5, 2);
    expect(notification.isRead).toBe(true);
    expect(notification.save).toHaveBeenCalledTimes(1);
    expect(
      notificationRealtimeEvents.publishUnreadCountChanged,
    ).toHaveBeenCalledWith(2);
    await expect(service.markAsRead(5, 2)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('marks all unread notifications for the requested recipient only', async () => {
    await service.markAllAsRead(2);

    expect(notificationModel.update).toHaveBeenCalledWith(
      { isRead: true },
      { where: { recipientId: 2, isRead: false } },
    );
    expect(
      notificationRealtimeEvents.publishUnreadCountChanged,
    ).toHaveBeenCalledWith(2);
  });
});
