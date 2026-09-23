import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { IProjectDetail } from '@flowdesk/shared';
import { ProjectsApiService } from '../../services/projects-api.service';

@Component({
  selector: 'app-project-overview',
  imports: [CommonModule, RouterModule],
  templateUrl: './project-overview.component.html',
  styleUrl: './project-overview.component.scss',
})
export class ProjectOverviewComponent implements OnInit {
  project = signal<IProjectDetail | null>(null);
  isLoading = signal(true);
  errorMessage = signal<string | null>(null);
  private readonly route = inject(ActivatedRoute);
  private readonly projectsApi = inject(ProjectsApiService);

  ngOnInit(): void {
    void this.loadProject();
  }

  private async loadProject(): Promise<void> {
    const projectId = Number(this.route.snapshot.paramMap.get('projectId'));
    try {
      this.project.set(await this.projectsApi.findOne(projectId));
    } catch {
      this.errorMessage.set('Could not load this project — you may not have access to it.');
    } finally {
      this.isLoading.set(false);
    }
  }
}
