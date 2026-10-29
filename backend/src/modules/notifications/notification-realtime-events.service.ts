import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';

@Injectable()
export class NotificationRealtimeEvents {
  private readonly unreadCountChanges = new Subject<number>();
  readonly unreadCountChanged$ = this.unreadCountChanges.asObservable();

  publishUnreadCountChanged(userId: number): void {
    this.unreadCountChanges.next(userId);
  }
}
