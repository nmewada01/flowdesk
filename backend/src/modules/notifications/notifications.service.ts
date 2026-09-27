import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { INotificationItem } from '@flowdesk/shared';
import { NotificationModel } from './models/notification.model';

const RECENT_NOTIFICATIONS_LIMIT = 20;

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(NotificationModel)
    private readonly notificationModel: typeof NotificationModel,
  ) {}

  // Called from IssuesService/ProjectsService whenever something happens
  // that a specific person should be told about. Silently does nothing when
  // the recipient IS the actor — you don't need to be notified of your own
  // actions (e.g. assigning an issue to yourself).
  async notifyUser(
    recipientId: number,
    actorId: number | null,
    message: string,
    context?: { projectId?: number; issueId?: number },
  ): Promise<void> {
    console.log('recipientId: ', recipientId);
    console.log('actorId: ', actorId);
    console.log('message: ', message);
    console.log('context: ', context);
    if (recipientId === actorId) return;
    console.log(recipientId, '==', actorId);
    await this.notificationModel.create({
      recipientId,
      actorId: actorId ?? null,
      message,
      projectId: context?.projectId ?? null,
      issueId: context?.issueId ?? null,
    } as NotificationModel);
  }

  async findRecentForUser(userId: number): Promise<INotificationItem[]> {
    const rows = await this.notificationModel.findAll({
      where: { recipientId: userId },
      order: [['createdAt', 'DESC']],
      limit: RECENT_NOTIFICATIONS_LIMIT,
    });

    return rows.map((row) => ({
      notificationId: row.notificationId,
      message: row.message,
      isRead: row.isRead,
      timestamp: row.createdAt.toISOString(),
      projectId: row.projectId ?? undefined,
      issueId: row.issueId ?? undefined,
    }));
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
  }

  async markAllAsRead(userId: number): Promise<void> {
    await this.notificationModel.update(
      { isRead: true },
      { where: { recipientId: userId, isRead: false } },
    );
  }
}
