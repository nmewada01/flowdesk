import { Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { getError, ILoginRequest, IRegisterRequest, IUserProfile } from '@flowdesk/shared';
import { AuthApiService } from '../../features/auth/services/auth-api.service';
import { TokenStorageService } from './token-storage.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _currentUser = signal<IUserProfile | null>(null);
  readonly currentUser = this._currentUser.asReadonly();

  // Prevents multiple simultaneous 401 responses
  // from triggering multiple refresh requests.
  private refreshInProgress: Promise<string> | null = null;

  constructor(
    private readonly authApi: AuthApiService,
    private readonly tokenStorage: TokenStorageService,
    private readonly router: Router,
  ) {}

  isAuthenticated(): boolean {
    return this.tokenStorage.accessToken() !== null;
  }

  async register(payload: IRegisterRequest): Promise<IUserProfile> {
    try {
      return await this.authApi.register(payload);
    } catch (error) {
      throw getError(error);
    }
  }

  async login(payload: ILoginRequest): Promise<IUserProfile> {
    try {
      const response = await this.authApi.login(payload);
      console.log('response: ', response);

      this.tokenStorage.setTokens(response.accessToken, response.refreshToken);

      this._currentUser.set(response.user);

      return response.user;
    } catch (error) {
      throw getError(error);
    }
  }

  async refreshAccessToken(): Promise<string> {
    const refreshToken = this.tokenStorage.getRefreshToken();

    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    // If refresh is already happening, wait for the same request.
    if (this.refreshInProgress) {
      return await this.refreshInProgress;
    }

    this.refreshInProgress = this.performTokenRefresh(refreshToken);

    try {
      return await this.refreshInProgress;
    } finally {
      this.refreshInProgress = null;
    }
  }

  private async performTokenRefresh(refreshToken: string): Promise<string> {
    try {
      const response = await this.authApi.refresh(refreshToken);

      this.tokenStorage.setTokens(response.accessToken, response.refreshToken);

      return response.accessToken;
    } catch (error) {
      throw getError(error);
    }
  }

  async logout(): Promise<void> {
    const refreshToken = this.tokenStorage.getRefreshToken();
    console.log('refreshToken ==>', refreshToken);

    // Clear local state immediately.
    this.tokenStorage.clear();
    this._currentUser.set(null);

    // Revoke refresh token on the backend.
    if (refreshToken) {
      try {
        await this.authApi.logout(refreshToken);
      } catch (error) {
        console.log('error: ', error);
        console.error('Failed to revoke refresh token:', error);
      }
    }
    await this.router.navigate(['/auth/login']);
  }

  async loginWithGoogle(idToken: string): Promise<IUserProfile> {
    try {
      console.log('loginWithGoogle: inside');

      const res = await this.authApi.googleLogin(idToken);

      this.tokenStorage.setTokens(res.accessToken, res.refreshToken);
      this._currentUser.set(res.user);

      return res.user ? res.user : ({} as IUserProfile);
    } catch (error) {
      throw getError(error);
    }
  }
}
