import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { IComment, IIssueDetail, IssueStatus } from '@flowdesk/shared';
import { CommentsApiService } from '../../comments-api.service';
import { IssuesApiService } from '../../services/issues-api.service';
import { AuthService } from '../../../../core/auth/auth.service';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';
import { SkeletonComponent } from '../../../../shared/atoms/skeleton/skeleton.component';

@Component({
  selector: 'app-issue-detail',
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  templateUrl: './issue-detail.component.html',
  styleUrl: './issue-detail.component.scss',
})
export class IssueDetailComponent implements OnInit {
  canManageIssues = computed(() => this.authService.hasPermission('issues:manage'));
  issue = signal<IIssueDetail | null>(null);
  comments = signal<IComment[]>([]);
  isLoading = signal(true);
  isUpdating = signal(false);
  isPostingComment = signal(false);
  projectId = 0;
  statuses: IssueStatus[] = ['todo', 'in-progress', 'qa', 'done'];

  private readonly route = inject(ActivatedRoute);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly commentsApi = inject(CommentsApiService);
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);

  commentForm = this.fb.group({
    body: ['', [Validators.required, Validators.maxLength(2000)]],
  });

  async ngOnInit(): Promise<void> {
    this.projectId = Number(this.route.snapshot.paramMap.get('projectId'));
    const issueId = Number(this.route.snapshot.paramMap.get('issueId'));

    const [issue, comments] = await Promise.all([
      this.issuesApi.findOne(this.projectId, issueId),
      this.commentsApi.findAllForIssue(this.projectId, issueId),
    ]);
    this.issue.set(issue);
    this.comments.set(comments);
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

  async onPostComment(): Promise<void> {
    const current = this.issue();
    if (!current || this.commentForm.invalid) return;

    this.isPostingComment.set(true);
    const body = this.commentForm.getRawValue().body ?? '';
    const comment = await this.commentsApi.addComment(this.projectId, current.issueId, body);
    this.comments.update((existing) => [...existing, comment]);
    this.commentForm.reset();
    this.isPostingComment.set(false);
  }
}
