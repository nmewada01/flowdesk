import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { IIssueDetail, IssueStatus } from '@flowdesk/shared';
import { IssuesApiService } from '../../services/issues-api.service';

@Component({
  selector: 'app-issue-detail',
  imports: [CommonModule, RouterModule],
  templateUrl: './issue-detail.component.html',
  styleUrl: './issue-detail.component.scss',
})
export class IssueDetailComponent implements OnInit {
  issue = signal<IIssueDetail | null>(null);
  isLoading = signal(true);
  isUpdating = signal(false);
  projectId = 0;
  statuses: IssueStatus[] = ['todo', 'in-progress', 'qa', 'done'];
  private readonly route = inject(ActivatedRoute);
  private readonly issuesApi = inject(IssuesApiService);

  async ngOnInit(): Promise<void> {
    this.projectId = Number(this.route.snapshot.paramMap.get('projectId'));
    const issueId = Number(this.route.snapshot.paramMap.get('issueId'));
    this.issue.set(await this.issuesApi.findOne(this.projectId, issueId));
    this.isLoading.set(false);
  }

  async onStatusChange(status: string): Promise<void> {
    const current = this.issue();
    if (!current) return;
    this.isUpdating.set(true);
    this.issue.set(
      await this.issuesApi.update(this.projectId, current.issueId, {
        status: status as IssueStatus,
      }),
    );
    this.isUpdating.set(false);
  }
}
