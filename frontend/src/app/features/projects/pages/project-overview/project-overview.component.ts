import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { IIssueDetail, IProjectDetail } from '@flowdesk/shared';
import { ProjectsApiService } from '../../services/projects-api.service';
import { IssuesApiService } from '../../../issues/services/issues-api.service';

@Component({
  selector: 'app-project-overview',
  imports: [CommonModule, RouterModule],
  templateUrl: './project-overview.component.html',
  styleUrl: './project-overview.component.scss',
})
export class ProjectOverviewComponent implements OnInit {
  project = signal<IProjectDetail | null>(null);
  issues = signal<IIssueDetail[]>([]);
  isLoading = signal(true);
  errorMessage = signal<string | null>(null);
  projectId = 0;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly issuesApi = inject(IssuesApiService);

  ngOnInit(): void {
    void this.loadProject();
  }

  private async loadProject(): Promise<void> {
    this.projectId = Number(this.route.snapshot.paramMap.get('projectId'));
    try {
      const [project, issues] = await Promise.all([
        this.projectsApi.findOne(this.projectId),
        this.issuesApi.findAllForProject(this.projectId),
      ]);
      this.project.set(project);
      this.issues.set(issues);
    } catch {
      this.errorMessage.set('Could not load this project — you may not have access to it.');
    } finally {
      this.isLoading.set(false);
    }
  }

  openIssue(issueId: number): void {
    this.router.navigate(['/projects', this.projectId, 'issues', issueId]);
  }

  newIssue(): void {
    this.router.navigate(['/projects', this.projectId, 'issues', 'new']);
  }
}
