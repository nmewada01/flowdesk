import { Component, inject, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { NotificationsStateService } from '../../notifications/notifications-state.service';

@Component({
  selector: 'app-notification-bell',
  imports: [RouterModule],
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.scss',
})
export class NotificationBellComponent implements OnInit {
  private readonly notificationsState = inject(NotificationsStateService);
  unreadCount = this.notificationsState.unreadCount;

  ngOnInit(): void {
    this.notificationsState.refreshUnreadCount();
  }
}
