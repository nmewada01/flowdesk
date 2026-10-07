import {
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { getError, IProjectMember, IProjectMemberCandidate } from '@flowdesk/shared';
import { catchError, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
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
  searchCandidates = signal<IProjectMemberCandidate[]>([]);
  selectedCandidate = signal<IProjectMemberCandidate | null>(null);
  isSearchLoading = signal(false);
  searchError = signal<string | null>(null);
  isSearchOpen = signal(false);
  activeCandidateIndex = signal(-1);
  currentUserId = computed(() => this.authService.currentUser()?.userId ?? null);
  canManage = input(false);

  private readonly fb = inject(FormBuilder);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly authService = inject(AuthService);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  form = this.fb.nonNullable.group({ search: '' });

  readonly getInitials = getInitials;
  readonly getAvatarColorIndex = getAvatarColorIndex;

  constructor() {
    this.form.controls.search.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((value) => {
          const query = value.trim();
          this.selectedCandidate.set(null);
          this.activeCandidateIndex.set(-1);
          this.searchError.set(null);
          this.isSearchOpen.set(query.length > 0);
          this.searchCandidates.set([]);
          if (query.length < 2) {
            this.isSearchLoading.set(false);
            return of([] as IProjectMemberCandidate[]);
          }

          this.isSearchLoading.set(true);
          return this.projectsApi.searchMemberCandidates(this.projectId(), query).pipe(
            catchError((error: unknown) => {
              this.searchError.set(getError(error).message);
              return of([] as IProjectMemberCandidate[]);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((candidates) => {
        const existingIds = new Set(this.members().map((member) => member.userId));
        this.searchCandidates.set(
          candidates.filter((candidate) => !existingIds.has(candidate.userId)),
        );
        this.isSearchLoading.set(false);
      });

    effect(() => {
      this.form.reset();
      this.selectedCandidate.set(null);
      this.searchCandidates.set([]);
      this.isSearchOpen.set(false);
      this.errorMessage.set(null);
      void this.reloadMembers();
    });
  }

  async onAddMember(): Promise<void> {
    const candidate = this.selectedCandidate();
    if (!candidate) {
      this.errorMessage.set('Select a member from the search results.');
      this.form.controls.search.markAsTouched();
      return;
    }
    if (this.members().some((member) => member.userId === candidate.userId)) {
      this.errorMessage.set('This user is already a member of the project.');
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      const member = await this.projectsApi.addMemberByUserId(this.projectId(), candidate.userId);
      this.members.update((list) => [...list, member]);
      this.form.reset();
      this.selectedCandidate.set(null);
      this.searchCandidates.set([]);
      this.isSearchOpen.set(false);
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

  selectCandidate(candidate: IProjectMemberCandidate): void {
    if (this.members().some((member) => member.userId === candidate.userId)) return;
    this.selectedCandidate.set(candidate);
    this.form.controls.search.setValue(candidate.name, { emitEvent: false });
    this.searchCandidates.set([]);
    this.isSearchOpen.set(false);
    this.activeCandidateIndex.set(-1);
    this.errorMessage.set(null);
  }

  onSearchKeydown(event: KeyboardEvent): void {
    const candidates = this.searchCandidates();
    if (event.key === 'Escape') {
      this.isSearchOpen.set(false);
      return;
    }
    if (event.key === 'ArrowDown' && candidates.length) {
      event.preventDefault();
      this.isSearchOpen.set(true);
      this.activeCandidateIndex.update((index) => (index + 1) % candidates.length);
    } else if (event.key === 'ArrowUp' && candidates.length) {
      event.preventDefault();
      this.activeCandidateIndex.update((index) => (index <= 0 ? candidates.length - 1 : index - 1));
    } else if (event.key === 'Enter' && this.activeCandidateIndex() >= 0) {
      event.preventDefault();
      const candidate = candidates[this.activeCandidateIndex()];
      if (candidate) this.selectCandidate(candidate);
    }
  }

  @HostListener('document:pointerdown', ['$event'])
  closeSearchOnOutsideClick(event: PointerEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.isSearchOpen.set(false);
    }
  }
}
