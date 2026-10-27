import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, RouterModule } from '@angular/router';
import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
  transferArrayItem,
} from '@angular/cdk/drag-drop';
import { getError, IIssueDetail, IssueStatus, Permission } from '@flowdesk/shared';
import { IssuesApiService } from '../../../issues/services/issues-api.service';
import { AuthService } from '../../../../core/auth/auth.service';
import { getAvatarColorIndex, getInitials } from '../../../../shared/utils/get-initials';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { SkeletonComponent } from '../../../../shared/atoms/skeleton/skeleton.component';
import { IssuesTableComponent } from '../../../issues/components/issues-table/issues-table.component';
import {
  IssueViewToggleComponent,
  IssueView,
} from '../../components/issue-view-toggle/issue-view-toggle.component';
import { CreateIssueComponent } from '../../../issues/pages/create-issue/create-issue.component';
import { DrawerContainerComponent } from '../../../../shared/atoms/drawer-container/drawer-container.component';
import { RightDrawerComponent } from '../../../../shared/atoms/right-drawer/right-drawer.component';
import { BoardSocketService } from '../../services/board-socket.service';
import { BoardColumn } from '../../interface/board.interface';
import { IssueStatusChangedEvent } from '../../interface/board-socket.interface';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { ISSUE_PRIORITY_ICONS, ISSUE_STATUS_ICONS } from '../../../../shared/icons/app-icons';

@Component({
  selector: 'app-board',
  imports: [
    CommonModule,
    RouterModule,
    DragDropModule,
    BadgeComponent,
    IconComponent,
    SkeletonComponent,
    IssuesTableComponent,
    IssueViewToggleComponent,
    CreateIssueComponent,
    DrawerContainerComponent,
    RightDrawerComponent,
  ],
  templateUrl: './board.component.html',
  styleUrl: './board.component.scss',
})
export class BoardComponent implements OnInit, OnDestroy {
  private readonly BOARD_COLUMN_DEFINITIONS = [
    { status: 'todo', title: 'To Do' },
    { status: 'in-progress', title: 'In Progress' },
    { status: 'qa', title: 'QA' },
    { status: 'done', title: 'Done' },
  ] as const;
  readonly ISSUE_PRIORITY_ICONS = ISSUE_PRIORITY_ICONS;
  readonly ISSUE_STATUS_ICONS = ISSUE_STATUS_ICONS;
  private readonly createIssueForm = viewChild.required(CreateIssueComponent);

  canManageIssues = computed(() => this.authService.hasPermission(Permission.ISSUES_MANAGE));
  projectId = 0;
  isLoading = signal(true);
  errorMessage = signal<string | null>(null);
  view = signal<IssueView>('board');
  issues = signal<IIssueDetail[]>([]);
  isCreateIssueDrawerOpen = signal(false);
  createIssueStatus = signal<IssueStatus>('todo');
  readonly getInitials = getInitials;
  readonly getAvatarColorIndex = getAvatarColorIndex;
  columns = signal<BoardColumn[]>(
    this.BOARD_COLUMN_DEFINITIONS.map((column) => ({ ...column, issues: [] })),
  );

  private readonly route = inject(ActivatedRoute);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly authService = inject(AuthService);
  private readonly boardSocket = inject(BoardSocketService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.boardSocket.statusChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.handleRemoteStatusChange(event));
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.onProjectRouteChanged(params);
    });
  }

  ngOnDestroy(): void {
    if (this.projectId) this.boardSocket.leaveProject(this.projectId);
  }

  private onProjectRouteChanged(params: ParamMap): void {
    const nextProjectId = Number(params.get('projectId'));
    if (!Number.isSafeInteger(nextProjectId) || nextProjectId < 1) return;

    if (this.projectId && this.projectId !== nextProjectId) {
      this.boardSocket.leaveProject(this.projectId);
    }
    this.projectId = nextProjectId;
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.boardSocket.joinProject(nextProjectId);
    void this.loadProjectIssues(nextProjectId);
  }

  private async loadProjectIssues(projectId: number): Promise<void> {
    try {
      const issues = await this.issuesApi.findAllForProject(projectId);
      if (projectId !== this.projectId) return;
      this.issues.set(issues);
      this.columns.set(this.groupIssuesByStatus(issues));
    } catch {
      if (projectId !== this.projectId) return;
      this.errorMessage.set('Could not load the board — you may not have access to this project.');
    } finally {
      if (projectId === this.projectId) this.isLoading.set(false);
    }
  }

  private handleRemoteStatusChange(event: IssueStatusChangedEvent): void {
    if (event.updatedBy === this.authService.currentUser()?.userId) return;
    if (!this.BOARD_COLUMN_DEFINITIONS.some((column) => column.status === event.status)) return;

    let foundIssue = false;
    this.issues.update((issues) =>
      issues.map((issue) => {
        if (issue.issueId !== event.issueId) return issue;
        foundIssue = true;
        return { ...issue, status: event.status };
      }),
    );
    if (foundIssue) this.columns.set(this.groupIssuesByStatus(this.issues()));
  }

  async onIssueDropped(event: CdkDragDrop<IIssueDetail[]>): Promise<void> {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
      return;
    }

    const movedIssue = event.previousContainer.data[event.previousIndex];
    const previousStatus = movedIssue.status;
    const newStatus = event.container.id as IssueStatus;

    // Optimistic move: the card jumps columns immediately. If the update
    // fails server-side, we put it back exactly where it came from and
    // surface why, rather than leaving the board out of sync with the DB.
    transferArrayItem(
      event.previousContainer.data,
      event.container.data,
      event.previousIndex,
      event.currentIndex,
    );
    movedIssue.status = newStatus;
    this.issues.update((issues) => [...issues]);

    try {
      await this.issuesApi.update(this.projectId, movedIssue.issueId, { status: newStatus });
    } catch (error) {
      transferArrayItem(
        event.container.data,
        event.previousContainer.data,
        event.currentIndex,
        event.previousIndex,
      );
      movedIssue.status = previousStatus;
      this.issues.update((issues) => [...issues]);
      this.errorMessage.set(getError(error).message);
    }
  }

  async openCreateIssueDrawer(status: IssueStatus): Promise<void> {
    this.createIssueStatus.set(status);
    this.isCreateIssueDrawerOpen.set(true);
    await this.createIssueForm().reloadMembers();
  }

  closeCreateIssueDrawer(): void {
    this.createIssueForm().cancelAiDraftRequest();
    this.isCreateIssueDrawerOpen.set(false);
  }

  async onIssueCreated(issue: IIssueDetail): Promise<void> {
    let createdIssue = issue;
    const targetStatus = this.createIssueStatus();
    if (targetStatus !== issue.status) {
      try {
        createdIssue = await this.issuesApi.update(this.projectId, issue.issueId, {
          status: targetStatus,
        });
      } catch (error) {
        this.errorMessage.set(
          `Issue created in To Do, but it could not be moved to ${targetStatus}: ${getError(error).message}`,
        );
      }
    }
    this.issues.update((issues) => [createdIssue, ...issues]);
    this.columns.set(this.groupIssuesByStatus(this.issues()));
    this.closeCreateIssueDrawer();
  }

  private groupIssuesByStatus(issues: IIssueDetail[]): BoardColumn[] {
    return this.BOARD_COLUMN_DEFINITIONS.map((definition) => ({
      ...definition,
      issues: issues.filter((issue) => issue.status === definition.status),
    }));
  }
}
