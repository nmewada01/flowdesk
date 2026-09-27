import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { IDashboardOverview } from '@flowdesk/shared';
import { AuthService } from '../../../../core/auth/auth.service';
import { MyProjectsComponent } from '../../components/my-projects/my-projects.component';
import { MyWorkComponent } from '../../components/my-work/my-work.component';
import { NotificationsPanelComponent } from '../../components/notifications-panel/notifications-panel.component';
import { RecentActivityComponent } from '../../components/recent-activity/recent-activity.component';
import { StatsOverviewComponent } from '../../components/stats-overview/stats-overview.component';
import { WelcomeBannerComponent } from '../../components/welcome-banner/welcome-banner.component';
import { DashboardService } from '../../services/dashboard.service';

@Component({
  selector: 'app-dashboard',
  imports: [
    CommonModule,
    WelcomeBannerComponent,
    StatsOverviewComponent,
    MyProjectsComponent,
    MyWorkComponent,
    RecentActivityComponent,
    NotificationsPanelComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  overview = signal<IDashboardOverview | null>(null);
  isLoading = signal(true);
  public readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);

  // Placeholder permission check until real permissions are fetched —
  // hides "Create Project" for viewers. Swap for a real permission check
  // once /auth/me or a dedicated permissions endpoint exposes them.
  canCreateProject = computed(() =>
    (this.authService.currentUser()?.roles ?? []).some((role) => role !== 'viewer'),
  );

  ngOnInit(): void {
    void this.dashboardService
      .getOverview()
      .then((overview) => this.overview.set(overview))
      .finally(() => this.isLoading.set(false));
  }

  onNotificationRead(notificationId: number): void {
    const current = this.overview();
    if (!current) return;
    this.overview.set({
      ...current,
      notifications: current.notifications.map((n) =>
        n.notificationId === notificationId ? { ...n, isRead: true } : n,
      ),
    });
  }
}
