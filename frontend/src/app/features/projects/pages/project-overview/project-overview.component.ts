import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { IIssueDetail, IProjectDetail, Permission } from '@flowdesk/shared';
import { ProjectsApiService } from '../../services/projects-api.service';
import { CreateIssueComponent } from '../../../issues/pages/create-issue/create-issue.component';
import { DrawerContainerComponent } from '../../../../shared/atoms/drawer-container/drawer-container.component';
import { RightDrawerComponent } from '../../../../shared/atoms/right-drawer/right-drawer.component';
import { IssuesApiService } from '../../../issues/services/issues-api.service';
import { ProjectMembersComponent } from '../../components/project-members/project-members.component';
import { AuthService } from '../../../../core/auth/auth.service';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { SkeletonComponent } from '../../../../shared/atoms/skeleton/skeleton.component';
import { WorkloadChartComponent } from '../../components/workload-chart/workload-chart.component';
import { getAvatarColorIndex, getInitials } from '../../../../shared/utils/get-initials';
import { ISSUE_PRIORITY_ICONS, ISSUE_STATUS_ICONS } from '../../../../shared/icons/app-icons';
import { AnchorTagComponent } from '../../../../shared/atoms/anchor-tag/anchor-tag.component';
@Component({
  selector: 'app-project-overview',
  imports: [
    CommonModule,
    RouterModule,
    RightDrawerComponent,
    DrawerContainerComponent,
    CreateIssueComponent,
    ProjectMembersComponent,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    AnchorTagComponent,
    SkeletonComponent,
    WorkloadChartComponent,
  ],
  templateUrl: './project-overview.component.html',
  styleUrl: './project-overview.component.scss',
})
export class ProjectOverviewComponent {
  readonly ISSUE_PRIORITY_ICONS = ISSUE_PRIORITY_ICONS;
  readonly ISSUE_STATUS_ICONS = ISSUE_STATUS_ICONS;
  readonly getInitials = getInitials;
  readonly getAvatarColorIndex = getAvatarColorIndex;
  private readonly createIssueForm = viewChild.required(CreateIssueComponent);

  canManageIssues = computed(() => this.authService.hasPermission(Permission.ISSUES_MANAGE));
  canManageMembers = computed(() => this.authService.hasPermission(Permission.PROJECTS_MANAGE));
  projectId = signal(0);
  project = signal<IProjectDetail | null>(null);
  issues = signal<IIssueDetail[]>([]);
  isLoading = signal(true);
  errorMessage = signal<string | null>(null);
  isCreateIssueDrawerOpen = signal(false);
  isMembersDrawerOpen = signal(false);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly authService = inject(AuthService);

  constructor() {
    // The router reuses this component when only :projectId changes, so
    // ngOnInit would run once and go stale. paramMap emits on every change.
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      void this.loadProjectWorkspace(Number(params.get('projectId')));
    });
  }

  openIssue(issueId: number): void {
    void this.router.navigate(['/projects', this.projectId(), 'issues', issueId]);
  }

  openCreateIssueDrawer(): void {
    this.isCreateIssueDrawerOpen.set(true);
  }

  onCreateIssue(): void {
    this.openCreateIssueDrawer();
    void this.createIssueForm().reloadMembers();
  }

  closeCreateIssueDrawer(): void {
    this.createIssueForm().cancelAiDraftRequest();
    this.isCreateIssueDrawerOpen.set(false);
  }

  onIssueCreated(issue: IIssueDetail): void {
    this.issues.update((list) => [issue, ...list]);
    this.closeCreateIssueDrawer();
  }

  private async loadProjectWorkspace(projectId: number): Promise<void> {
    this.projectId.set(projectId);
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.project.set(null);
    this.issues.set([]);

    try {
      const [project, issues] = await Promise.all([
        this.projectsApi.findProjectById(projectId),
        this.issuesApi.findAllForProject(projectId),
      ]);
      // Ignore a slow response if the user has already switched projects.
      if (this.projectId() !== projectId) return;
      this.project.set(project);
      this.issues.set(issues);
    } catch {
      if (this.projectId() !== projectId) return;
      this.errorMessage.set('Could not load this project — you may not have access to it.');
    } finally {
      if (this.projectId() === projectId) {
        this.isLoading.set(false);
      }
    }
  }

  openMembersDrawer(): void {
    this.isMembersDrawerOpen.set(true);
  }

  closeMembersDrawer(): void {
    this.isMembersDrawerOpen.set(false);
  }

  onMemberCountChanged(memberCount: number): void {
    this.project.update((current) => (current ? { ...current, memberCount } : current));
  }
}
