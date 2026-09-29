import { CommonModule } from '@angular/common';
import { Component, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getError, IProjectDetail } from '@flowdesk/shared';
import { ProjectsApiService } from '../../services/projects-api.service';

@Component({
  selector: 'app-create-project',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './create-project.component.html',
  styleUrl: './create-project.component.scss',
})
export class CreateProjectComponent {
  created = output<IProjectDetail>();
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  private readonly fb = inject(FormBuilder);
  private readonly projectsApi = inject(ProjectsApiService);

  form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    key: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9]{2,10}$/)]],
    description: ['', Validators.maxLength(500)],
  });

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
      const { name, key, description } = this.form.getRawValue();
      const project = await this.projectsApi.create({
        name: name ?? '',
        key: key ?? '',
        description: description ?? '',
      });
      this.created.emit(project);
      this.form.reset();
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
