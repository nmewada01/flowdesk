import { CommonModule } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { INotificationItem } from '@flowdesk/shared';
import { NotificationsApiService } from '../../../notifications/services/notification-api.service';

@Component({
  selector: 'app-notifications-panel',
  imports: [CommonModule],
  templateUrl: './notifications-panel.component.html',
  styleUrl: './notifications-panel.component.scss',
})
export class NotificationsPanelComponent {
  private readonly notificationsApi = inject(NotificationsApiService);
  private readonly router = inject(Router);

  notifications = input.required<INotificationItem[]>();
  notificationRead = output<number>();

  async onNotificationClick(notification: INotificationItem): Promise<void> {
    if (!notification.isRead) {
      await this.notificationsApi.markAsRead(notification.notificationId);
      this.notificationRead.emit(notification.notificationId);
    }
    if (notification.issueId && notification.projectId) {
      this.router.navigate(['/projects', notification.projectId, 'issues', notification.issueId]);
    } else if (notification.projectId) {
      this.router.navigate(['/projects', notification.projectId]);
    }
  }

  async onMarkAllRead(): Promise<void> {
    await this.notificationsApi.markAllAsRead();
    this.notifications().forEach((n) => this.notificationRead.emit(n.notificationId));
  }
}
