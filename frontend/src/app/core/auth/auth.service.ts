import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ILoginRequest, IRegisterRequest, IUserProfile } from '@flowdesk/shared';
import { AuthApiService } from '../../features/auth/services/auth-api.service';
import { TokenStorageService } from './token-storage.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _currentUser = signal<IUserProfile | null>(null);
  private readonly permissionSet = computed(() => new Set(this.currentUser()?.permissions ?? []));
  readonly currentUser = this._currentUser.asReadonly();
  private refreshInProgress: Promise<string> | null = null;

  private readonly authApi = inject(AuthApiService);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly router = inject(Router);

  isAuthenticated(): boolean {
    return !!this.tokenStorage.accessToken();
  }

  register(payload: IRegisterRequest): Promise<IUserProfile> {
    return this.authApi.register(payload);
  }

  async login(payload: ILoginRequest): Promise<IUserProfile> {
    const response = await this.authApi.login(payload);
    this.tokenStorage.setAccessToken(response.accessToken);
    this._currentUser.set(response.user);
    return response.user;
  }

  async loginWithGoogle(idToken: string): Promise<IUserProfile> {
    const response = await this.authApi.googleLogin(idToken);
    this.tokenStorage.setAccessToken(response.accessToken);
    this._currentUser.set(response.user);
    return response.user;
  }

  // Called once at app startup (see app.config.ts). The HttpOnly cookie
  // goes along automatically — if there's a valid session, this silently
  // restores it before the router evaluates any guards. This is what fixes
  // "reload kicks me to login."
  async restoreSession(): Promise<void> {
    try {
      const response = await this.authApi.refresh();
      this.tokenStorage.setAccessToken(response.accessToken);
      this._currentUser.set(response.user);
    } catch {
      this.tokenStorage.clear();
      this._currentUser.set(null);
    }
  }

  async refreshAccessToken(): Promise<string> {
    if (this.refreshInProgress) return this.refreshInProgress;
    this.refreshInProgress = this.performTokenRefresh();
    try {
      return await this.refreshInProgress;
    } finally {
      this.refreshInProgress = null;
    }
  }

  private async performTokenRefresh(): Promise<string> {
    const response = await this.authApi.refresh();
    this.tokenStorage.setAccessToken(response.accessToken);
    this._currentUser.set(response.user);
    return response.accessToken;
  }

  async logout(): Promise<void> {
    this.tokenStorage.clear();
    this._currentUser.set(null);
    try {
      await this.authApi.logout();
    } catch {
      // best-effort — local state is already cleared regardless
    }
    await this.router.navigate(['/auth/login']);
  }

  hasPermission(permission: string): boolean {
    console.log('permissionSet', this.permissionSet());
    return this.permissionSet().has(permission);
  }
}
