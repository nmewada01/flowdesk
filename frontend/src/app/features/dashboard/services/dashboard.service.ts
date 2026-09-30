import { inject, Injectable } from '@angular/core';
import { IDashboardOverview } from '@flowdesk/shared';
import { ProjectsApiService } from '../../projects/services/projects-api.service';
import { ActivityApiService } from '../../activity/services/activity-api.service';
import { IssuesApiService } from '../../issues/services/issues-api.service';
import { NotificationsApiService } from '../../notifications/services/notification-api.service';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly activityApi = inject(ActivityApiService);
  private readonly notificationsApi = inject(NotificationsApiService);

  async getOverview(): Promise<IDashboardOverview> {
    const [projects, myIssues, issueStats, recentActivity, activityTrend, notifications] =
      await Promise.all([
        this.projectsApi.findAll(),
        this.issuesApi.findMine(),
        this.issuesApi.findMyIssueStats(),
        this.activityApi.findMine(),
        this.activityApi.findMyIssueTrend(),
        this.notificationsApi.findMine(),
      ]);

    return {
      stats: { totalProjects: projects.length, ...issueStats },
      projects,
      myWork: myIssues.map((issue) => ({
        issueId: issue.issueId,
        key: issue.key,
        title: issue.title,
        projectId: issue.projectId,
        projectKey: issue.projectKey,
        status: issue.status,
        priority: issue.priority,
        dueDate: issue.dueDate ?? undefined,
        isOverdue: issue.isOverdue,
      })),
      recentActivity,
      activityTrend,
      notifications,
    };
  }
}
