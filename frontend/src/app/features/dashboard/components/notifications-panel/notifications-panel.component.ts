import { CommonModule } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { INotificationItem } from '@flowdesk/shared';
import { NotificationsApiService } from '../../../notifications/services/notification-api.service';
import { NotificationsStateService } from '../../../../core/notifications/notifications-state.service';
import { CardComponent } from '../../../../shared/atoms/card/card.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';

@Component({
  selector: 'app-notifications-panel',
  imports: [CommonModule, CardComponent, EmptyStateComponent, ButtonComponent],
  templateUrl: './notifications-panel.component.html',
  styleUrl: './notifications-panel.component.scss',
})
export class NotificationsPanelComponent {
  private readonly notificationsApi = inject(NotificationsApiService);
  private readonly router = inject(Router);
  private readonly notificationsState = inject(NotificationsStateService);

  notifications = input.required<INotificationItem[]>();
  notificationRead = output<number>();

  getInitials(name: string | undefined): string {
    if (!name) return 'FD';
    return name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }

  async onNotificationClick(notification: INotificationItem): Promise<void> {
    if (!notification.isRead) {
      await this.notificationsState.markAsRead(notification.notificationId);
      this.notificationRead.emit(notification.notificationId);
    }
    if (notification.issueId && notification.projectId) {
      await this.router.navigate(
        ['/projects', notification.projectId, 'issues', notification.issueId],
        {
          fragment: notification.commentId ? `comment-${notification.commentId}` : undefined,
        },
      );
    } else if (notification.projectId) {
      await this.router.navigate(['/projects', notification.projectId]);
    }
  }

  async onMarkAllRead(): Promise<void> {
    await this.notificationsState.markAllAsRead();
    this.notifications().forEach((n) => this.notificationRead.emit(n.notificationId));
  }
}
