import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { INotificationItem } from '@flowdesk/shared';
import { NotificationsApiService } from '../../../features/notifications/services/notification-api.service';
import { NotificationsStateService } from '../../notifications/notifications-state.service';
import { IconComponent } from '../../../shared/atoms/icon/icon.component';

@Component({
  selector: 'app-notification-bell',
  imports: [CommonModule, IconComponent],
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.scss',
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly notificationsApi = inject(NotificationsApiService);
  private readonly notificationsState = inject(NotificationsStateService);
  private readonly router = inject(Router);
  unreadCount = this.notificationsState.unreadCount;
  notifications = signal<INotificationItem[]>([]);
  isOpen = signal(false);
  isLoading = signal(false);
  loadFailed = signal(false);

  ngOnInit(): void {
    this.notificationsState.startRealtimeUpdates();
  }

  ngOnDestroy(): void {
    this.notificationsState.stopRealtimeUpdates();
  }

  async toggleNotifications(event: MouseEvent): Promise<void> {
    event.stopPropagation();
    if (this.isOpen()) {
      this.isOpen.set(false);
      return;
    }

    this.isOpen.set(true);
    this.isLoading.set(true);
    this.loadFailed.set(false);
    try {
      this.notifications.set(await this.notificationsApi.findMine());
    } catch {
      this.loadFailed.set(true);
    } finally {
      this.isLoading.set(false);
    }
  }

  async onNotificationClick(notification: INotificationItem): Promise<void> {
    if (!notification.isRead) {
      await this.notificationsState.markAsRead(notification.notificationId);
      this.notifications.update((items) =>
        items.map((item) =>
          item.notificationId === notification.notificationId ? { ...item, isRead: true } : item,
        ),
      );
    }

    this.isOpen.set(false);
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
    this.notifications.update((items) => items.map((item) => ({ ...item, isRead: true })));
  }

  getInitials(name: string | undefined): string {
    if (!name) return 'FD';
    return name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.isOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    this.isOpen.set(false);
  }
}
