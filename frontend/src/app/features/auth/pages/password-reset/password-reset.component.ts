import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { getError } from '@flowdesk/shared';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { ThemeToggleComponent } from '../../../../shared/atoms/theme-toggle/theme-toggle.component';
import { AuthApiService } from '../../services/auth-api.service';
import { AnchorTagComponent } from '../../../../shared/atoms/anchor-tag/anchor-tag.component';

@Component({
  selector: 'app-password-reset',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    ButtonComponent,
    ThemeToggleComponent,
    AnchorTagComponent,
  ],
  templateUrl: './password-reset.component.html',
  styleUrl: './password-reset.component.scss',
})
export class PasswordResetComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly authApi = inject(AuthApiService);

  readonly mode = this.route.snapshot.routeConfig?.path === 'reset-password' ? 'reset' : 'request';
  readonly resetToken = this.route.snapshot.queryParamMap.get('token') ?? '';
  readonly isSubmitting = signal(false);
  readonly requestSent = signal(false);
  readonly passwordReset = signal(false);
  readonly passwordMismatch = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly requestForm = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
  });

  readonly resetForm = this.formBuilder.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
  });

  get requestControls() {
    return this.requestForm.controls;
  }

  get resetControls() {
    return this.resetForm.controls;
  }

  async submitRequest(): Promise<void> {
    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      await this.authApi.requestPasswordReset(this.requestControls.email.value ?? '');
      this.requestSent.set(true);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async submitReset(): Promise<void> {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    if (this.resetControls.password.value !== this.resetControls.confirmPassword.value) {
      this.passwordMismatch.set(true);
      return;
    }
    if (!this.resetToken) {
      this.errorMessage.set('This reset link is invalid or expired. Request a new one.');
      return;
    }

    this.passwordMismatch.set(false);
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      await this.authApi.resetPassword(this.resetToken, this.resetControls.password.value ?? '');
      this.passwordReset.set(true);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
