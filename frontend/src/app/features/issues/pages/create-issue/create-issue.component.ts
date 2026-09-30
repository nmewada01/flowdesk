import { CommonModule } from '@angular/common';
import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getError, IIssueDetail, IssuePriority } from '@flowdesk/shared';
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

  private readonly fb = inject(FormBuilder);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly projectsApi = inject(ProjectsApiService);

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

  constructor() {
    effect(() => {
      this.form.reset({ priority: 'medium' });
      void this.reloadMembers();
    });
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

  async reloadMembers(): Promise<void> {
    try {
      const members = await this.projectsApi.findProjectMembers(this.projectId());
      this.members.set(members);
    } catch {
      this.members.set([]);
    }
  }
}
