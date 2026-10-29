import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/sequelize';
import { INotificationItem, SettingCategory } from '@flowdesk/shared';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { CommentNotificationType } from '../comments/comment-recipient-resolver';
import { IssueModel } from '../issues/model/issue.model';
import { UserModel } from '../users/models/user.model';
import {
  ActivityEmailAction,
  ActivityEmailPayload,
  CommentEmailPayload,
} from './interface/email-notification.types';
import { EmailOutboxModel } from './models/email-outbox.model';
import { NotificationModel } from './models/notification.model';
import { SettingsService } from '../settings/settings.service';
import { CreateCommentNotificationsEvent } from './interface/comment-notification.interface';
import { NotificationRealtimeEvents } from './notification-realtime-events.service';

const RECENT_NOTIFICATIONS_LIMIT = 20;

@Injectable()
export class NotificationsService {
  constructor(
    @InjectConnection() private readonly sequelize: Sequelize,
    @InjectModel(UserModel)
    private readonly userModel: typeof UserModel,
    @InjectModel(NotificationModel)
    private readonly notificationModel: typeof NotificationModel,
    @InjectModel(EmailOutboxModel)
    private readonly emailOutboxModel: typeof EmailOutboxModel,
    private readonly settingsService: SettingsService,
    private readonly notificationRealtimeEvents: NotificationRealtimeEvents,
  ) {}

  // Called from IssuesService/ProjectsService whenever something happens
  // that a specific person should be told about. Silently does nothing when
  // the recipient IS the actor — you don't need to be notified of your own
  // actions (e.g. assigning an issue to yourself).
  async notifyUser(
    recipientId: number,
    actorId: number | null,
    message: string,
    context?: {
      projectId?: number;
      issueId?: number;
      email?: {
        category: SettingCategory;
        action: ActivityEmailAction;
        projectName: string;
        entityName: string;
        detail?: string | null;
      };
    },
  ): Promise<void> {
    if (recipientId === actorId) return;
    await this.sequelize.transaction(async (transaction) => {
      const notification = await this.notificationModel.create(
        {
          recipientId,
          actorId: actorId ?? null,
          type: 'activity',
          message,
          projectId: context?.projectId ?? null,
          issueId: context?.issueId ?? null,
          commentId: null,
        } as NotificationModel,
        { transaction },
      );

      transaction.afterCommit(() => {
        this.notificationRealtimeEvents.publishUnreadCountChanged(recipientId);
      });

      if (!context?.email || !context.projectId) return;
      if (
        !(await this.settingsService.isEmailNotificationEnabled(
          context.email.category,
        ))
      )
        return;

      const [recipient, actor] = await Promise.all([
        this.userModel.findByPk(recipientId, {
          attributes: ['userId', 'name', 'email'],
          transaction,
        }),
        actorId
          ? this.userModel.findByPk(actorId, {
              attributes: ['userId', 'name'],
              transaction,
            })
          : Promise.resolve(null),
      ]);
      if (!recipient?.email) return;

      const { category, ...emailContent } = context.email;
      const payload: ActivityEmailPayload = {
        kind: 'activity',
        ...emailContent,
        emailCategory: category,
        recipientName: recipient.name || 'there',
        actorName: actor?.name || 'A FlowDesk user',
        projectId: context.projectId,
        issueId: context.issueId,
        timestamp: new Date().toISOString(),
      };
      await this.emailOutboxModel.create(
        {
          notificationId: notification.notificationId,
          recipientEmail: recipient.email,
          payload: payload as unknown as Record<string, unknown>,
          attempts: 0,
          availableAt: new Date(),
        } as EmailOutboxModel,
        { transaction },
      );
    });
  }

  async createCommentNotifications(
    event: CreateCommentNotificationsEvent,
    transaction: Transaction,
  ): Promise<void> {
    const isEmailEnabled =
      await this.settingsService.isEmailNotificationEnabled('comment');
    const recipientIds = new Set<number>();
    for (const recipient of event.recipients) {
      recipientIds.add(recipient.userId);
      const isIssueReporter = recipient.userId === event.issue.reporterId;
      const message = this.commentMessage(
        recipient.type,
        event.actorName,
        event.issue,
        isIssueReporter,
      );
      const notification = await this.notificationModel.create(
        {
          recipientId: recipient.userId,
          actorId: event.actorId,
          type: recipient.type,
          message,
          projectId: event.projectId,
          issueId: event.issue.issueId,
          commentId: event.comment.commentId,
        } as NotificationModel,
        { transaction },
      );

      if (isEmailEnabled) {
        const payload: CommentEmailPayload = {
          recipientName: recipient.name,
          actorName: event.actorName,
          actorAvatar: null,
          projectId: event.projectId,
          issueId: event.issue.issueId,
          issueKey: event.issue.issueKey,
          issueTitle: event.issue.title,
          commentId: event.comment.commentId,
          commentContent: event.comment.body,
          parentCommentContent: event.parentComment?.body ?? null,
          mentionedUsers: event.mentionedUsers.map((user) => user.name),
          mentionNames: Object.fromEntries(
            event.mentionedUsers.map((user) => [
              user.username.toLowerCase(),
              user.name,
            ]),
          ),
          notificationType: recipient.type,
          isIssueReporter,
          timestamp: event.comment.createdAt.toISOString(),
        };
        await this.emailOutboxModel.create(
          {
            notificationId: notification.notificationId,
            recipientEmail: recipient.email,
            payload: payload as unknown as Record<string, unknown>,
            attempts: 0,
            availableAt: new Date(),
          } as EmailOutboxModel,
          { transaction },
        );
      }
    }
    if (recipientIds.size) {
      transaction.afterCommit(() => {
        recipientIds.forEach((userId) =>
          this.notificationRealtimeEvents.publishUnreadCountChanged(userId),
        );
      });
    }
  }

  async findRecentForUser(userId: number): Promise<INotificationItem[]> {
    const rows = await this.notificationModel.findAll({
      where: { recipientId: userId },
      include: [
        { model: UserModel, as: 'actor', attributes: ['userId', 'name'] },
      ],
      order: [['createdAt', 'DESC']],
      limit: RECENT_NOTIFICATIONS_LIMIT,
    });

    return rows.map((row) => ({
      notificationId: row.notificationId,
      message: row.message,
      type: row.type as INotificationItem['type'],
      actorName: row.actor?.name,
      isRead: row.isRead,
      timestamp: row.createdAt.toISOString(),
      projectId: row.projectId ?? undefined,
      issueId: row.issueId ?? undefined,
      commentId: row.commentId ?? undefined,
    }));
  }

  private commentMessage(
    type: CommentNotificationType,
    actorName: string,
    issue: IssueModel,
    isIssueReporter: boolean,
  ): string {
    if (type === 'comment_replied') {
      return `${actorName} replied to your comment on ${issue.issueKey}`;
    }
    if (type === 'user_mentioned') {
      return `${actorName} mentioned you in a comment on ${issue.issueKey}`;
    }
    return isIssueReporter
      ? `${actorName} commented on your issue ${issue.issueKey}`
      : `${actorName} commented on issue ${issue.issueKey}`;
  }

  async getUnreadCount(userId: number): Promise<number> {
    return this.notificationModel.count({
      where: { recipientId: userId, isRead: false },
    });
  }

  async markAsRead(notificationId: number, userId: number): Promise<void> {
    const notification = await this.notificationModel.findByPk(notificationId);
    if (!notification || notification.recipientId !== userId) {
      throw new ForbiddenException('You cannot modify this notification');
    }
    notification.isRead = true;
    await notification.save();
    this.notificationRealtimeEvents.publishUnreadCountChanged(userId);
  }

  async markAllAsRead(userId: number): Promise<void> {
    await this.notificationModel.update(
      { isRead: true },
      { where: { recipientId: userId, isRead: false } },
    );
    this.notificationRealtimeEvents.publishUnreadCountChanged(userId);
  }
}
