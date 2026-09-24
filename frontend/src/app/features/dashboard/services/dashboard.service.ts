import { inject, Injectable } from '@angular/core';
import { IDashboardOverview } from '@flowdesk/shared';
import { DashboardMockService } from './dashboard-mock.service';
import { ProjectsApiService } from '../../projects/services/projects-api.service';
import { IssuesApiService } from '../../issues/issues-api.service';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly mock = inject(DashboardMockService);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly issuesApi = inject(IssuesApiService);

  async getOverview(): Promise<IDashboardOverview> {
    const [mocked, projects, myIssues] = await Promise.all([
      this.mock.getOverview(),
      this.projectsApi.findAll(),
      this.issuesApi.findMine(),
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
