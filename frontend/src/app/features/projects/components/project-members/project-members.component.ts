import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getError, IProjectMember } from '@flowdesk/shared';
import { AuthService } from '../../../../core/auth/auth.service';
import { ProjectsApiService } from '../../services/projects-api.service';
import { getAvatarColorIndex, getInitials } from '../../../../shared/utils/get-initials';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';
import { SkeletonComponent } from '../../../../shared/atoms/skeleton/skeleton.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';

@Component({
  selector: 'app-project-members',
  imports: [ReactiveFormsModule, EmptyStateComponent, SkeletonComponent, ButtonComponent],
  templateUrl: './project-members.component.html',
  styleUrl: './project-members.component.scss',
})
export class ProjectMembersComponent {
  projectId = input.required<number>();
  memberCountChanged = output<number>();

  members = signal<IProjectMember[]>([]);
  isLoading = signal(false);
  isSubmitting = signal(false);
  removingUserId = signal<number | null>(null);
  errorMessage = signal<string | null>(null);
  currentUserId = computed(() => this.authService.currentUser()?.userId ?? null);
  canManage = input(false);

  private readonly fb = inject(FormBuilder);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly authService = inject(AuthService);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  readonly getInitials = getInitials;
  readonly getAvatarColorIndex = getAvatarColorIndex;

  constructor() {
    effect(() => {
      this.form.reset();
      this.errorMessage.set(null);
      void this.reloadMembers();
    });
  }

  async onAddMember(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      const member = await this.projectsApi.addMemberByEmail(
        this.projectId(),
        this.form.getRawValue().email ?? '',
      );
      this.members.update((list) => [...list, member]);
      this.form.reset();
      this.memberCountChanged.emit(this.members().length);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async onRemoveMember(member: IProjectMember): Promise<void> {
    if (
      !confirm(
        `Remove ${member.name} from this project? Their assigned issues will become unassigned.`,
      )
    ) {
      return;
    }
    this.removingUserId.set(member.userId);
    this.errorMessage.set(null);
    try {
      await this.projectsApi.removeMemberFromProject(this.projectId(), member.userId);
      this.members.update((list) => list.filter((m) => m.userId !== member.userId));
      this.memberCountChanged.emit(this.members().length);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.removingUserId.set(null);
    }
  }

  async reloadMembers(): Promise<void> {
    this.isLoading.set(true);
    try {
      const members = await this.projectsApi.findProjectMembers(this.projectId());
      this.members.set(members);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isLoading.set(false);
    }
  }
}
