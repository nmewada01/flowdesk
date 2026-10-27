import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  getError,
  IAiCapabilities,
  IIssueDetail,
  IIssueDraft,
  IssuePriority,
} from '@flowdesk/shared';
import { AiApiService } from '../../../ai/services/ai-api.service';
import { ProjectsApiService } from '../../../projects/services/projects-api.service';
import { IssuesApiService } from '../../services/issues-api.service';

@Component({
  selector: 'app-create-issue',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './create-issue.component.html',
  styleUrl: './create-issue.component.scss',
})
export class CreateIssueComponent {
  readonly priorities: { value: IssuePriority; label: string }[] = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'urgent', label: 'Urgent' },
  ];

  projectId = input.required<number>();
  created = output<IIssueDetail>();

  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);
  members = signal<{ userId: number; name: string }[]>([]);

  aiCapabilities = signal<IAiCapabilities | null>(null);
  aiDraftText = signal('');
  aiSuggestion = signal<IIssueDraft | null>(null);
  aiErrorMessage = signal<string | null>(null);
  isAiLoading = signal(false);
  showAiSlowHint = signal(false);
  aiCapabilityLoaded = signal(false);

  private readonly fb = inject(FormBuilder);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly aiApi = inject(AiApiService);
  private readonly destroyRef = inject(DestroyRef);
  private aiAbortController: AbortController | null = null;
  private aiRequestSequence = 0;
  private aiSlowHintTimer: ReturnType<typeof setTimeout> | null = null;
  private aiDeadlineTimer: ReturnType<typeof setTimeout> | null = null;

  form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(255)]],
    description: [''],
    priority: ['medium' as IssuePriority],
    assigneeId: [null as number | null],
    dueDate: [''],
  });

  get formControls() {
    return this.form.controls;
  }

  get aiSectionVisible(): boolean {
    return this.aiCapabilityLoaded() && this.aiCapabilities()?.issueDrafting === true;
  }

  get aiDraftLength(): number {
    return this.aiDraftText().length;
  }

  get isAiDraftValid(): boolean {
    const length = this.aiDraftText().trim().length;
    return length >= 10 && length <= 1000;
  }

  get hasExistingText(): boolean {
    return Boolean(
      this.form.get('title')?.value?.toString().trim() ||
      this.form.get('description')?.value?.toString().trim(),
    );
  }

  constructor() {
    effect(() => {
      const projectId = this.projectId();
      this.cancelAiDraftRequest();
      this.form.reset({ priority: 'medium' });
      this.resetAiState();
      void this.reloadMembers(projectId);
      void this.loadAiCapabilities(projectId);
    });
    this.destroyRef.onDestroy(() => this.cancelAiDraftRequest());
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      const raw = this.form.getRawValue();
      const issue = await this.issuesApi.create(this.projectId(), {
        title: raw.title!,
        description: raw.description || undefined,
        priority: raw.priority ?? 'medium',
        assigneeId: raw.assigneeId ? Number(raw.assigneeId) : undefined,
        dueDate: raw.dueDate || undefined,
      });
      this.created.emit(issue);
      this.form.reset({ priority: 'medium' });
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async onSuggestIssueDraft(): Promise<void> {
    const roughText = this.aiDraftText().trim();
    if (roughText.length < 10 || roughText.length > 1000) {
      this.aiErrorMessage.set('Describe the problem in 10 to 1000 characters.');
      return;
    }

    const projectId = this.projectId();
    const requestSequence = ++this.aiRequestSequence;
    const controller = new AbortController();
    let timedOut = false;
    this.aiAbortController = controller;
    this.isAiLoading.set(true);
    this.showAiSlowHint.set(false);
    this.aiErrorMessage.set(null);
    this.aiSlowHintTimer = setTimeout(() => {
      if (requestSequence === this.aiRequestSequence) {
        this.showAiSlowHint.set(true);
      }
    }, 3000);
    this.aiDeadlineTimer = setTimeout(() => {
      if (requestSequence !== this.aiRequestSequence) {
        return;
      }
      timedOut = true;
      controller.abort();
      this.isAiLoading.set(false);
      this.showAiSlowHint.set(false);
      this.aiErrorMessage.set(
        'The draft is taking too long. You can keep editing or write the issue manually.',
      );
    }, 10000);

    try {
      const draft = await this.aiApi.createIssueDraft(projectId, roughText, controller.signal);
      if (
        timedOut ||
        requestSequence !== this.aiRequestSequence ||
        projectId !== this.projectId()
      ) {
        return;
      }
      this.aiSuggestion.set(draft);
    } catch (error) {
      if (requestSequence !== this.aiRequestSequence || projectId !== this.projectId()) {
        return;
      }
      if (timedOut) {
        return;
      }
      if (!controller.signal.aborted) {
        this.aiErrorMessage.set(getError(error).message);
      }
    } finally {
      if (requestSequence === this.aiRequestSequence) {
        this.clearAiRequestTimers();
        this.aiAbortController = null;
        this.isAiLoading.set(false);
        this.showAiSlowHint.set(false);
      }
    }
  }

  cancelAiDraftRequest(showMessage = false): void {
    this.aiRequestSequence += 1;
    this.aiAbortController?.abort();
    this.aiAbortController = null;
    this.clearAiRequestTimers();
    this.isAiLoading.set(false);
    this.showAiSlowHint.set(false);
    if (showMessage) {
      this.aiErrorMessage.set('Draft cancelled. You can keep editing or write the issue manually.');
    }
  }

  applySuggestion(): void {
    const suggestion = this.aiSuggestion();
    if (!suggestion) {
      return;
    }

    this.form.patchValue({
      title: suggestion.title,
      description: suggestion.description,
      priority: suggestion.priority,
    });
    this.aiSuggestion.set(null);
    this.aiDraftText.set('');
    this.aiErrorMessage.set(null);
  }

  dismissSuggestion(): void {
    this.aiSuggestion.set(null);
    this.aiErrorMessage.set(null);
  }

  private resetAiState(): void {
    this.aiCapabilities.set(null);
    this.aiDraftText.set('');
    this.aiSuggestion.set(null);
    this.aiErrorMessage.set(null);
    this.isAiLoading.set(false);
    this.showAiSlowHint.set(false);
    this.aiCapabilityLoaded.set(false);
  }

  private clearAiRequestTimers(): void {
    if (this.aiSlowHintTimer !== null) {
      clearTimeout(this.aiSlowHintTimer);
      this.aiSlowHintTimer = null;
    }
    if (this.aiDeadlineTimer !== null) {
      clearTimeout(this.aiDeadlineTimer);
      this.aiDeadlineTimer = null;
    }
  }

  private async loadAiCapabilities(projectId: number): Promise<void> {
    try {
      const capabilities = await this.aiApi.findCapabilities();
      if (projectId === this.projectId()) {
        this.aiCapabilities.set(capabilities);
      }
    } catch {
      if (projectId === this.projectId()) {
        this.aiCapabilities.set({ issueDrafting: false });
      }
    } finally {
      if (projectId === this.projectId()) {
        this.aiCapabilityLoaded.set(true);
      }
    }
  }

  async reloadMembers(projectId = this.projectId()): Promise<void> {
    try {
      const members = await this.projectsApi.findProjectMembers(projectId);
      if (projectId === this.projectId()) {
        this.members.set(members);
      }
    } catch {
      if (projectId === this.projectId()) {
        this.members.set([]);
      }
    }
  }
}
