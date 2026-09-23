import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { getError } from '@flowdesk/shared';
import { ProjectsApiService } from '../../services/projects-api.service';

@Component({
  selector: 'app-create-project',
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './create-project.component.html',
  styleUrl: './create-project.component.scss',
})
export class CreateProjectComponent {
  form: FormGroup;
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);
  private readonly fb = inject(FormBuilder);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly router = inject(Router);

  constructor() {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(150)]],
      key: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9]{2,10}$/)]],
      description: ['', Validators.maxLength(500)],
    });
  }

  get formControls() {
    return this.form.controls;
  }

  onKeyInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.form.get('key')?.setValue(input.value.toUpperCase(), { emitEvent: false });
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      const project = await this.projectsApi.create(this.form.getRawValue());
      await this.router.navigate(['/projects', project.projectId]);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
