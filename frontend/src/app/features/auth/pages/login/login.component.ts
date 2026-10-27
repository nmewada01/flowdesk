import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { GoogleIdentityService } from '../../../../core/auth/google-identity.service';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { ThemeToggleComponent } from '../../../../shared/atoms/theme-toggle/theme-toggle.component';
import { getError } from '@flowdesk/shared';
import { AnchorTagComponent } from '../../../../shared/atoms/anchor-tag/anchor-tag.component';

@Component({
  selector: 'app-login',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    ButtonComponent,
    ThemeToggleComponent,
    AnchorTagComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements AfterViewInit {
  loginForm!: FormGroup;
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  get formControls() {
    return this.loginForm.controls;
  }

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly googleIdentity = inject(GoogleIdentityService);

  constructor() {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required],
    });
  }

  ngAfterViewInit(): void {
    this.googleIdentity.renderButton('googleSignInButton', (idToken) =>
      this.handleGoogleCredential(idToken),
    );
  }

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    try {
      await this.authService.login(this.loginForm.getRawValue());

      await this.router.navigate(['/dashboard']);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }

  private async handleGoogleCredential(idToken: string): Promise<void> {
    try {
      this.isSubmitting.set(true);
      this.errorMessage.set(null);

      await this.authService.loginWithGoogle(idToken);

      await this.router.navigate(['/dashboard']);
    } catch (error) {
      this.errorMessage.set(getError(error).message);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
