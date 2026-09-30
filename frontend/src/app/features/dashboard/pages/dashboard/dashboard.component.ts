import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { IDashboardOverview } from '@flowdesk/shared';
import { AuthService } from '../../../../core/auth/auth.service';
import { DashboardService } from '../../services/dashboard.service';
import { WelcomeBannerComponent } from '../../components/welcome-banner/welcome-banner.component';
import { StatsOverviewComponent } from '../../components/stats-overview/stats-overview.component';
import { MyProjectsComponent } from '../../components/my-projects/my-projects.component';
import { MyWorkComponent } from '../../components/my-work/my-work.component';
import { RecentActivityComponent } from '../../components/recent-activity/recent-activity.component';
import { NotificationsPanelComponent } from '../../components/notifications-panel/notifications-panel.component';
import { ProjectContextService } from '../../../../core/services/project-context.service';
import { SkeletonComponent } from '../../../../shared/atoms/skeleton/skeleton.component';
import { DashboardChartsComponent } from '../../components/dashboard-charts/dashboard-charts.component';

@Component({
  selector: 'app-dashboard',
  imports: [
    WelcomeBannerComponent,
    StatsOverviewComponent,
    MyProjectsComponent,
    MyWorkComponent,
    RecentActivityComponent,
    NotificationsPanelComponent,
    SkeletonComponent,
    DashboardChartsComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly projectContext = inject(ProjectContextService);
  readonly authService = inject(AuthService);

  overview = signal<IDashboardOverview | null>(null);
  isLoading = signal(true);

  // Reads the SAME signal the drawer writes to — there is no second copy
  // of "which project is selected" anywhere in the app.
  selectedProjectId = this.projectContext.selectedProjectId;

  canCreateProject = computed(() => this.authService.hasPermission('projects:manage'));

  filteredProjects = computed(() => {
    const all = this.overview()?.projects ?? [];
    const id = this.selectedProjectId();
    return id === null ? all : all.filter((p) => p.projectId === id);
  });

  filteredMyWork = computed(() => {
    const all = this.overview()?.myWork ?? [];
    const id = this.selectedProjectId();
    return id === null ? all : all.filter((issue) => issue.projectId === id);
  });

  filteredActivity = computed(() => {
    const all = this.overview()?.recentActivity ?? [];
    const id = this.selectedProjectId();
    if (id === null) return all;
    const key = this.overview()?.projects.find((p) => p.projectId === id)?.key;
    return all.filter((activity) => activity.projectKey === key);
  });

  filteredStats = computed(() => {
    const overview = this.overview();
    if (!overview) return null;
    const id = this.selectedProjectId();
    if (id === null) return overview.stats;

    const project = overview.projects.find((p) => p.projectId === id);
    const myWork = this.filteredMyWork();
    return {
      totalProjects: 1,
      openIssues: project?.openIssues ?? 0,
      completedIssues: project?.completedIssues ?? 0,
      inProgressIssues: myWork.filter((i) => i.status === 'in-progress').length,
      inQaIssues: myWork.filter((i) => i.status === 'qa').length,
      assignedToMe: myWork.length,
      overdueIssues: myWork.filter((i) => i.isOverdue).length,
    };
  });

  ngOnInit(): void {
    void this.loadOverview();
  }

  private async loadOverview(): Promise<void> {
    this.overview.set(await this.dashboardService.getOverview());
    this.isLoading.set(false);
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
