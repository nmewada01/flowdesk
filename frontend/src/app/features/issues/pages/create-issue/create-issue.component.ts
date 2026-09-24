import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { getError } from '@flowdesk/shared';
import { ProjectsApiService } from '../../../projects/services/projects-api.service';
import { IssuesApiService } from '../../services/issues-api.service';

@Component({
  selector: 'app-create-issue',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './create-issue.component.html',
  styleUrl: './create-issue.component.scss',
})
export class CreateIssueComponent implements OnInit {
  form: FormGroup;
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);
  members = signal<{ userId: number; name: string }[]>([]);
  projectId = 0;
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly issuesApi = inject(IssuesApiService);
  private readonly projectsApi = inject(ProjectsApiService);

  constructor() {
    this.form = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(255)]],
      description: [''],
      priority: ['medium'],
      assigneeId: [null],
      dueDate: [''],
    });
  }

  async ngOnInit(): Promise<void> {
    this.projectId = Number(this.route.snapshot.paramMap.get('projectId'));
    this.members.set(await this.projectsApi.getMembers(this.projectId));
  }

  get formControls() {
    return this.form.controls;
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
      const issue = await this.issuesApi.create(this.projectId, {
        title: raw.title,
        description: raw.description || undefined,
        priority: raw.priority,
        assigneeId: raw.assigneeId ? Number(raw.assigneeId) : undefined,
        dueDate: raw.dueDate || undefined,
      });
      await this.router.navigate(['/projects', this.projectId, 'issues', issue.issueId]);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
