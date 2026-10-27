import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { ThemeToggleComponent } from '../../../../shared/atoms/theme-toggle/theme-toggle.component';
import { getError } from '@flowdesk/shared';
import { AnchorTagComponent } from '../../../../shared/atoms/anchor-tag/anchor-tag.component';

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;

  return password === confirmPassword ? null : { passwordsMismatch: true };
}

@Component({
  selector: 'app-register',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    ButtonComponent,
    ThemeToggleComponent,
    AnchorTagComponent,
  ],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss',
})
export class RegisterComponent {
  registerForm: FormGroup;
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    this.registerForm = this.fb.group(
      {
        name: ['', Validators.required],
        username: ['', [Validators.required, Validators.pattern(/^[a-z0-9_]{3,30}$/i)]],
        email: ['', [Validators.required, Validators.email]],
        password: ['', [Validators.required, Validators.minLength(8)]],
        confirmPassword: ['', Validators.required],
      },
      {
        validators: passwordsMatchValidator,
      },
    );
  }

  get formControls() {
    return this.registerForm.controls;
  }

  async onSubmit(): Promise<void> {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const { name, username, email, password } = this.registerForm.getRawValue();

    try {
      await this.authService.register({
        name,
        username,
        email,
        password,
      });

      // Registration does not automatically log the user in.
      // The user must perform a fresh login.
      await this.router.navigate(['/auth/login']);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
