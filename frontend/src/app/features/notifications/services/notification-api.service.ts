import { inject, Injectable } from '@angular/core';
import { getError, INotificationItem, IResponse } from '@flowdesk/shared';
import { NOTIFICATIONS_API } from '../api-url';
import { HttpService } from '../../../core/services/http.service';

@Injectable({ providedIn: 'root' })
export class NotificationsApiService {
  private readonly httpService = inject(HttpService);

  async findMine(): Promise<INotificationItem[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<INotificationItem[]>>(
        NOTIFICATIONS_API.MY,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async markAsRead(notificationId: number): Promise<void> {
    try {
      await this.httpService.patchRequest(NOTIFICATIONS_API.MARK_READ(notificationId), {});
    } catch (error) {
      throw getError(error);
    }
  }

  async markAllAsRead(): Promise<void> {
    try {
      await this.httpService.postRequest(NOTIFICATIONS_API.MARK_ALL_READ, {});
    } catch (error) {
      throw getError(error);
    }
  }

  async getUnreadCount(): Promise<number> {
    try {
      const response = await this.httpService.getRequest<IResponse<number>>(
        NOTIFICATIONS_API.UNREAD_COUNT,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }
}
