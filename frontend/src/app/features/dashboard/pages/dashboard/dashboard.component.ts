import { Component, computed, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IDashboardOverview } from '@flowdesk/shared';
import { AuthService } from '../../../../core/auth/auth.service';
import { DashboardService } from '../../services/dashboard.service';
import { WelcomeBannerComponent } from '../../components/welcome-banner/welcome-banner.component';
import { StatsOverviewComponent } from '../../components/stats-overview/stats-overview.component';
import { MyProjectsComponent } from '../../components/my-projects/my-projects.component';
import { MyWorkComponent } from '../../components/my-work/my-work.component';
import { RecentActivityComponent } from '../../components/recent-activity/recent-activity.component';
import { NotificationsPanelComponent } from '../../components/notifications-panel/notifications-panel.component';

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

  // Placeholder permission check until real permissions are fetched —
  // hides "Create Project" for viewers. Swap for a real permission check
  // once /auth/me or a dedicated permissions endpoint exposes them.
  canCreateProject = computed(() =>
    (this.authService.currentUser()?.roles ?? []).some((role) => role !== 'viewer'),
  );

  constructor(
    public readonly authService: AuthService,
    private readonly dashboardService: DashboardService,
  ) {}

  async ngOnInit(): Promise<void> {
    this.overview.set(await this.dashboardService.getOverview());
    this.isLoading.set(false);
  }
}
