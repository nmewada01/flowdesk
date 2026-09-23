import { inject, Injectable } from '@angular/core';
import { IDashboardOverview } from '@flowdesk/shared';
import { DashboardMockService } from './dashboard-mock.service';
import { ProjectsApiService } from '../../projects/services/projects-api.service';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly mock = inject(DashboardMockService);
  private readonly projectsApi = inject(ProjectsApiService);

  async getOverview(): Promise<IDashboardOverview> {
    const [mocked, projects] = await Promise.all([
      this.mock.getOverview(),
      this.projectsApi.findAll(),
    ]);

    return {
      ...mocked,
      projects,
      stats: { ...mocked.stats, totalProjects: projects.length },
    };
  }
}
