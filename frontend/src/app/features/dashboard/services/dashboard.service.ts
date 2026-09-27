import { inject, Injectable } from '@angular/core';
import { IDashboardOverview } from '@flowdesk/shared';
import { DashboardMockService } from './dashboard-mock.service';
import { ProjectsApiService } from '../../projects/services/projects-api.service';
import { ActivityApiService } from '../../activity/services/activity-api.service';
import { IssuesApiService } from '../../issues/services/issues-api.service';
import { NotificationsApiService } from '../../notifications/services/notification-api.service';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly mock = inject(DashboardMockService);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly activityApi = inject(ActivityApiService);
  private readonly notificationsApi = inject(NotificationsApiService);
  async getOverview(): Promise<IDashboardOverview> {
    const [mocked, projects, myIssues, recentActivity, notifications] = await Promise.all([
      this.mock.getOverview(),
      this.projectsApi.findAll(),
      this.issuesApi.findMine(),
      this.activityApi.findMine(),
      this.notificationsApi.findMine(),
    ]);

    const myWork = myIssues.map((issue) => ({
      issueId: issue.issueId,
      key: issue.key,
      title: issue.title,
      projectId: issue.projectId,
      projectKey: issue.projectKey,
      status: issue.status,
      priority: issue.priority,
      dueDate: issue.dueDate ?? undefined,
      isOverdue: issue.isOverdue,
    }));

    return {
      ...mocked,
      projects,
      myWork,
      recentActivity,
      notifications,
      stats: {
        ...mocked.stats,
        totalProjects: projects.length,
        assignedToMe: myIssues.length,
        overdueIssues: myIssues.filter((i) => i.isOverdue).length,
        openIssues: projects.reduce((sum, p) => sum + p.openIssues, 0),
        completedIssues: projects.reduce((sum, p) => sum + p.completedIssues, 0),
      },
    };
  }
}
