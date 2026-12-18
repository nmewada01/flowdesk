import { inject, Injectable } from '@angular/core';
import { AuthApiService } from '../../features/auth/services/auth-api.service';
import { GoogleIdentityCredentialResponse } from './interface/google-identity.interface';

@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private initializationPromise?: Promise<void>;
  private credentialCallback?: (idToken: string) => void;
  private readonly authApi = inject(AuthApiService);

  renderButton(elementId: string, onCredential: (idToken: string) => void): void {
    this.credentialCallback = onCredential;
    const google = window.google;
    if (!google) {
      // Script tag hasn't loaded yet (slow network) — retry shortly rather
      // than failing silently.
      setTimeout(() => this.renderButton(elementId, onCredential), 200);
      return;
    }

    this.initializationPromise ??= this.initialize();
    void this.initializationPromise
      .then(() => {
        const google = window.google;
        if (!google) {
          throw new Error('Google Identity script is unavailable');
        }
        google.accounts.id.renderButton(
          document.getElementById(elementId),
          {
            theme: 'outline',
            size: 'large',
            width: 300,
          },
        );
      })
      .catch((error: unknown) => {
        console.error('Unable to initialize Google Identity', error);
      });
  }

  private async initialize(): Promise<void> {
    const clientId = await this.authApi.getGoogleClientId();
    if (!clientId) {
      throw new Error('Google OAuth client ID is not configured');
    }
    const google = window.google;
    if (!google) {
      throw new Error('Google Identity script is unavailable');
    }
    google.accounts.id.initialize({
      client_id: clientId,
      callback: (response: GoogleIdentityCredentialResponse) =>
        this.credentialCallback?.(response.credential),
    });
  }
}
