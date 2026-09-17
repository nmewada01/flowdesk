import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TokenStorageService {
  // Deliberately NOT localStorage/sessionStorage: anything a script can read,
  // an XSS payload can read too. Kept as a plain in-memory signal instead.
  //
  // Known trade-off right now: a full page reload wipes this, so the user
  // gets logged out on refresh. That's expected until the refresh token
  // moves to an HttpOnly cookie (the security-hardening stage) — a cookie
  // survives reloads while still being invisible to JS. Don't "fix" this by
  // reaching for localStorage in the meantime; that just re-opens the XSS hole.
  private readonly _accessToken = signal<string | null>(null);
  private readonly _refreshToken = signal<string | null>(null);

  readonly accessToken = this._accessToken.asReadonly();

  setTokens(accessToken: string, refreshToken: string): void {
    this._accessToken.set(accessToken);
    this._refreshToken.set(refreshToken);
  }

  getRefreshToken(): string | null {
    return this._refreshToken();
  }

  clear(): void {
    this._accessToken.set(null);
    this._refreshToken.set(null);
  }
}
