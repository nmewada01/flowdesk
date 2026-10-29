import { ErrorHandler, inject, Injectable, signal } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { AuthService } from '../auth/auth.service';
import { TokenStorageService } from '../auth/token-storage.service';
import { environment } from '../../../environments/environment';
import { NotificationsApiService } from '../../features/notifications/services/notification-api.service';

@Injectable({ providedIn: 'root' })
export class NotificationsStateService {
  private readonly notificationsApi = inject(NotificationsApiService);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly authService = inject(AuthService);
  private readonly errorHandler = inject(ErrorHandler);
  private socket: Socket | null = null;
  private retryingUnauthorizedConnection = false;
  private countRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private countRefreshSequence = 0;
  readonly unreadCount = signal(0);

  async refreshUnreadCount(): Promise<void> {
    const requestSequence = ++this.countRefreshSequence;
    const count = await this.notificationsApi.getUnreadCount();
    if (requestSequence === this.countRefreshSequence) {
      this.unreadCount.set(count);
    }
  }

  startRealtimeUpdates(): void {
    this.refreshUnreadCountSafely();
    if (this.socket || !this.tokenStorage.accessToken()) return;

    const endpoint = environment.API_BASE_URL
      ? `${environment.API_BASE_URL}/notifications`
      : '/notifications';
    const socket = io(endpoint, {
      autoConnect: false,
      path: '/api/socket.io',
      auth: (callback) => {
        const token = this.tokenStorage.accessToken();
        callback(token ? { token } : {});
      },
    });
    this.socket = socket;

    socket.on('connect', () => {
      this.retryingUnauthorizedConnection = false;
      this.refreshUnreadCountSafely();
    });
    socket.on('notifications:unreadCountChanged', () => {
      this.scheduleUnreadCountRefresh();
    });
    socket.on('connect_error', (error: Error) => {
      if (error.message !== 'Unauthorized' || this.retryingUnauthorizedConnection) {
        return;
      }

      this.retryingUnauthorizedConnection = true;
      void this.authService
        .refreshAccessToken()
        .then(() => socket.connect())
        .catch((refreshError: unknown) => {
          this.errorHandler.handleError(refreshError);
          socket.disconnect();
        });
    });
    socket.connect();
  }

  stopRealtimeUpdates(): void {
    if (this.countRefreshTimer) clearTimeout(this.countRefreshTimer);
    this.countRefreshTimer = null;
    this.socket?.disconnect();
    this.socket = null;
    this.retryingUnauthorizedConnection = false;
  }

  async markAsRead(notificationId: number): Promise<void> {
    await this.notificationsApi.markAsRead(notificationId);
    this.unreadCount.update((n) => Math.max(0, n - 1));
  }

  async markAllAsRead(): Promise<void> {
    await this.notificationsApi.markAllAsRead();
    this.unreadCount.set(0);
  }

  private scheduleUnreadCountRefresh(): void {
    if (this.countRefreshTimer) clearTimeout(this.countRefreshTimer);
    this.countRefreshTimer = setTimeout(() => {
      this.countRefreshTimer = null;
      this.refreshUnreadCountSafely();
    }, 100);
  }

  private refreshUnreadCountSafely(): void {
    void this.refreshUnreadCount().catch((error: unknown) => this.errorHandler.handleError(error));
  }
}
