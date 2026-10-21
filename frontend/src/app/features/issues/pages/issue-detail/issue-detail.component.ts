import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  IComment,
  IIssueDetail,
  IProjectMember,
  IssuePriority,
  IssueStatus,
  IUpdateIssueRequest,
  Permission,
} from '@flowdesk/shared';
import { CommentsApiService } from '../../comments-api.service';
import { IssuesApiService } from '../../services/issues-api.service';
import { ProjectsApiService } from '../../../projects/services/projects-api.service';
import { AuthService } from '../../../../core/auth/auth.service';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';
import { SkeletonComponent } from '../../../../shared/atoms/skeleton/skeleton.component';
import { getAvatarColorIndex, getInitials } from '../../../../shared/utils/get-initials';
import { CommentThread, MentionState } from '../../interface/issue-detail.interface';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { ISSUE_PRIORITY_ICONS, ISSUE_STATUS_ICONS } from '../../../../shared/icons/app-icons';

@Component({
  selector: 'app-issue-detail',
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    BadgeComponent,
    IconComponent,
    ButtonComponent,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  templateUrl: './issue-detail.component.html',
  styleUrl: './issue-detail.component.scss',
})
export class IssueDetailComponent implements OnInit {
  readonly ISSUE_PRIORITY_ICONS = ISSUE_PRIORITY_ICONS;
  readonly ISSUE_STATUS_ICONS = ISSUE_STATUS_ICONS;
  readonly getInitials = getInitials;
  readonly getAvatarColorIndex = getAvatarColorIndex;
  canManageIssues = computed(() => this.authService.hasPermission(Permission.ISSUES_MANAGE));
  issue = signal<IIssueDetail | null>(null);
  comments = signal<IComment[]>([]);
  threadedComments = computed(() => this.buildThreads(this.comments()));
  members = signal<IProjectMember[]>([]);
  isLoading = signal(true);
  loadError = signal<string | null>(null);
  isUpdating = signal(false);
  updateError = signal<string | null>(null);
  isPostingComment = signal(false);
  isPostingReply = signal(false);
  isDeletingCommentId = signal<number | null>(null);
  commentError = signal<string | null>(null);
  replyingTo = signal<number | null>(null);
  mentionState = signal<MentionState | null>(null);
  highlightedCommentId = signal<number | null>(null);
  private pendingCommentFragment: string | null = null;
  projectId = 0;
  statuses: IssueStatus[] = ['todo', 'in-progress', 'qa', 'done'];
  priorities: IssuePriority[] = ['low', 'medium', 'high', 'urgent'];

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly commentsApi = inject(CommentsApiService);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);

  commentForm = this.fb.group({
    body: ['', [Validators.required, Validators.maxLength(2000)]],
  });
  replyForm = this.fb.group({
    body: ['', [Validators.required, Validators.maxLength(2000)]],
  });

  ngOnInit(): void {
    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fragment) => {
      this.pendingCommentFragment = fragment;
      this.scrollToCommentFromFragment();
    });
    this.projectId = Number(this.route.snapshot.paramMap.get('projectId'));
    const issueId = Number(this.route.snapshot.paramMap.get('issueId'));
    void this.loadIssue(issueId);
  }

  private async loadIssue(issueId: number): Promise<void> {
    try {
      const [issue, comments, members] = await Promise.all([
        this.issuesApi.findOne(this.projectId, issueId),
        this.commentsApi.findAllForIssue(this.projectId, issueId),
        this.projectsApi.findProjectMembers(this.projectId),
      ]);

      this.issue.set(issue);
      this.comments.set(comments);
      this.members.set(members);
      this.scrollToCommentFromFragment();
    } catch (error) {
      this.loadError.set(error instanceof Error ? error.message : 'Could not load issue');
    } finally {
      this.isLoading.set(false);
    }
  }

  async onStatusChange(event: Event): Promise<void> {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const status = this.statuses.find((candidate) => candidate === target.value);
    if (!status) return;
    const current = this.issue();
    if (!current) return;
    this.isUpdating.set(true);
    this.updateError.set(null);
    try {
      this.issue.set(
        await this.issuesApi.update(this.projectId, current.issueId, {
          status,
        }),
      );
    } catch (error) {
      this.updateError.set(error instanceof Error ? error.message : 'Could not update issue');
    } finally {
      this.isUpdating.set(false);
    }
  }

  async onAssigneeChange(event: Event): Promise<void> {
    const current = this.issue();
    if (!current) return;
    const select = event.target as HTMLSelectElement;
    this.isUpdating.set(true);
    this.updateError.set(null);
    try {
      this.issue.set(
        await this.issuesApi.update(this.projectId, current.issueId, {
          assigneeId: select.value ? Number(select.value) : null,
        }),
      );
    } catch (error) {
      select.value = current.assigneeId?.toString() ?? '';
      this.updateError.set(error instanceof Error ? error.message : 'Could not update assignee');
    } finally {
      this.isUpdating.set(false);
    }
  }

  async onPriorityChange(event: Event): Promise<void> {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const priority = this.priorities.find((candidate) => candidate === target.value);

    const current = this.issue();
    if (!priority || !current) return;
    this.isUpdating.set(true);
    this.updateError.set(null);
    try {
      this.issue.set(await this.issuesApi.update(this.projectId, current.issueId, { priority }));
    } catch (error) {
      target.value = current.priority;
      this.updateError.set(error instanceof Error ? error.message : 'Could not update priority');
    } finally {
      this.isUpdating.set(false);
    }
  }

  async onDueDateChange(event: Event): Promise<void> {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    await this.updateIssueField(
      { dueDate: target.value || null },
      target,
      this.issue()?.dueDate ?? '',
    );
  }

  async onTextFieldChange(field: 'title' | 'description', event: Event): Promise<void> {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    const value = target.value.trim();
    const current = this.issue();
    if (!current) return;
    if (field === 'title' && !value) {
      target.value = current.title;
      return;
    }
    const payload: Partial<IUpdateIssueRequest> =
      field === 'title' ? { title: value } : { description: value };
    await this.updateIssueField(
      payload,
      target,
      field === 'title' ? current.title : (current.description ?? ''),
    );
  }

  private async updateIssueField(
    payload: Partial<IUpdateIssueRequest>,
    target: HTMLInputElement | HTMLTextAreaElement,
    previousValue: string,
  ): Promise<void> {
    const current = this.issue();
    if (!current) return;
    this.isUpdating.set(true);
    this.updateError.set(null);
    try {
      this.issue.set(await this.issuesApi.update(this.projectId, current.issueId, payload));
    } catch (error) {
      target.value = previousValue;
      this.updateError.set(error instanceof Error ? error.message : 'Could not update issue');
    } finally {
      this.isUpdating.set(false);
    }
  }

  async onPostComment(): Promise<void> {
    const current = this.issue();
    if (!current || this.commentForm.invalid) return;

    this.isPostingComment.set(true);
    const body = this.commentForm.getRawValue().body ?? '';
    this.commentError.set(null);
    try {
      const comment = await this.commentsApi.addComment(this.projectId, current.issueId, body);
      this.comments.update((existing) => [...existing, comment]);
      this.commentForm.reset();
      this.mentionState.set(null);
    } catch (error) {
      this.commentError.set(error instanceof Error ? error.message : 'Could not post comment');
    } finally {
      this.isPostingComment.set(false);
    }
  }

  startReply(commentId: number): void {
    this.replyingTo.set(commentId);
    this.replyForm.reset();
    this.mentionState.set(null);
  }

  cancelReply(): void {
    this.replyingTo.set(null);
    this.replyForm.reset();
    this.mentionState.set(null);
  }

  async onPostReply(parentCommentId: number): Promise<void> {
    const current = this.issue();
    if (!current || this.replyForm.invalid) return;
    this.isPostingReply.set(true);
    this.commentError.set(null);
    try {
      const body = this.replyForm.getRawValue().body ?? '';
      const comment = await this.commentsApi.addComment(
        this.projectId,
        current.issueId,
        body,
        parentCommentId,
        this.canManageIssues(),
      );
      this.comments.update((existing) => [...existing, comment]);
      this.cancelReply();
    } catch (error) {
      this.commentError.set(error instanceof Error ? error.message : 'Could not post reply');
    } finally {
      this.isPostingReply.set(false);
    }
  }

  onMentionInput(editor: MentionState['editor'], event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    const prefix = textarea.value.slice(0, textarea.selectionStart);
    const match = /(?:^|\s)@([a-z0-9_]*)$/i.exec(prefix);
    if (!match) {
      this.mentionState.set(null);
      return;
    }
    const query = match[1].toLowerCase();
    const start = prefix.length - query.length - 1;
    const anchor = textarea.closest<HTMLElement>('.mention-anchor');
    if (!anchor) {
      this.mentionState.set(null);
      return;
    }
    const anchorRect = anchor.getBoundingClientRect();
    const caret = this.getCaretPosition(textarea);
    const left = Math.max(
      0,
      Math.min(caret.left - anchorRect.left, Math.max(0, anchorRect.width - 280)),
    );
    this.mentionState.set({
      editor,
      start,
      end: textarea.selectionStart,
      query,
      left,
      top: caret.bottom - anchorRect.top,
    });
  }

  mentionSuggestions(): IProjectMember[] {
    const state = this.mentionState();
    if (!state) return [];
    const currentUserId = this.authService.currentUser()?.userId;
    return this.members()
      .filter(
        (member) =>
          member.userId !== currentUserId && member.username.toLowerCase().startsWith(state.query),
      )
      .slice(0, 6);
  }

  canReplyTo(comment: IComment): boolean {
    return this.canManageIssues() || comment.isMentioned === true;
  }

  async onDeleteComment(commentId: number): Promise<void> {
    const current = this.issue();
    if (
      !current ||
      !window.confirm('Delete your comment? Any replies will remain in the discussion.')
    ) {
      return;
    }
    this.isDeletingCommentId.set(commentId);
    this.commentError.set(null);
    try {
      await this.commentsApi.deleteComment(this.projectId, current.issueId, commentId);
      this.comments.set(await this.commentsApi.findAllForIssue(this.projectId, current.issueId));
    } catch (error) {
      this.commentError.set(error instanceof Error ? error.message : 'Could not delete comment');
    } finally {
      this.isDeletingCommentId.set(null);
    }
  }

  selectMention(member: IProjectMember): void {
    const state = this.mentionState();
    if (!state) return;
    const control =
      state.editor === 'comment' ? this.commentForm.controls.body : this.replyForm.controls.body;
    const value = control.value ?? '';
    const mention = `@${member.username} `;
    control.setValue(`${value.slice(0, state.start)}${mention}${value.slice(state.end)}`);
    this.mentionState.set(null);
    requestAnimationFrame(() => {
      const textarea = document.querySelector<HTMLTextAreaElement>(
        `[data-comment-editor="${state.editor}"]`,
      );
      if (!textarea) return;
      const cursor = state.start + mention.length;
      textarea.focus();
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  getParentComment(comment: IComment): IComment | undefined {
    return comment.parentCommentId
      ? this.comments().find((candidate) => candidate.commentId === comment.parentCommentId)
      : undefined;
  }

  private buildThreads(comments: IComment[]): CommentThread[] {
    const byId = new Map<number, CommentThread>();
    for (const comment of comments) byId.set(comment.commentId, { ...comment, replies: [] });
    const roots: CommentThread[] = [];
    for (const thread of byId.values()) {
      const parent = thread.parentCommentId ? byId.get(thread.parentCommentId) : undefined;
      if (parent) parent.replies.push(thread);
      else roots.push(thread);
    }
    return roots;
  }

  private scrollToCommentFromFragment(): void {
    const match = /^comment-(\d+)$/.exec(
      this.pendingCommentFragment ?? this.route.snapshot.fragment ?? '',
    );
    if (!match) {
      this.highlightedCommentId.set(null);
      return;
    }
    const commentId = Number(match[1]);
    if (!this.comments().some((comment) => comment.commentId === commentId)) {
      this.highlightedCommentId.set(null);
      return;
    }
    this.highlightedCommentId.set(commentId);
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById(`comment-${commentId}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        }),
      ),
    );
  }

  private getCaretPosition(textarea: HTMLTextAreaElement): {
    left: number;
    bottom: number;
  } {
    const rect = textarea.getBoundingClientRect();
    const style = window.getComputedStyle(textarea);
    const mirror = document.createElement('div');
    const copiedStyles = [
      'boxSizing',
      'fontFamily',
      'fontSize',
      'fontWeight',
      'letterSpacing',
      'lineHeight',
      'padding',
      'border',
      'textAlign',
      'textIndent',
      'textTransform',
      'wordSpacing',
    ] as const;
    for (const property of copiedStyles) {
      mirror.style[property] = style[property];
    }
    mirror.style.position = 'fixed';
    mirror.style.visibility = 'hidden';
    mirror.style.overflow = 'hidden';
    mirror.style.whiteSpace = 'pre-wrap';
    mirror.style.overflowWrap = 'break-word';
    mirror.style.width = `${rect.width}px`;
    mirror.style.left = `${rect.left - textarea.scrollLeft}px`;
    mirror.style.top = `${rect.top - textarea.scrollTop}px`;
    mirror.textContent = textarea.value.slice(0, textarea.selectionStart);
    const marker = document.createElement('span');
    marker.textContent = '|';
    mirror.appendChild(marker);
    document.body.appendChild(mirror);
    const markerRect = marker.getBoundingClientRect();
    mirror.remove();
    return { left: markerRect.left, bottom: markerRect.bottom };
  }
}
