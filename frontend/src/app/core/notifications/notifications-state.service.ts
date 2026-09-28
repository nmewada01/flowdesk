import { inject, Injectable, signal } from '@angular/core';
import { NotificationsApiService } from '../../features/notifications/services/notification-api.service';

@Injectable({ providedIn: 'root' })
export class NotificationsStateService {
  private readonly notificationsApi = inject(NotificationsApiService);
  readonly unreadCount = signal(0);

  async refreshUnreadCount(): Promise<void> {
    this.unreadCount.set(await this.notificationsApi.getUnreadCount());
  }

  async markAsRead(notificationId: number): Promise<void> {
    await this.notificationsApi.markAsRead(notificationId);
    this.unreadCount.update((n) => Math.max(0, n - 1));
  }

  async markAllAsRead(): Promise<void> {
    await this.notificationsApi.markAllAsRead();
    this.unreadCount.set(0);
  }
}
