import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google?: any;
  }
}

@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private initialized = false;

  renderButton(elementId: string, onCredential: (idToken: string) => void): void {
    if (!window.google) {
      // Script tag hasn't loaded yet (slow network) — retry shortly rather
      // than failing silently.
      setTimeout(() => this.renderButton(elementId, onCredential), 200);
      return;
    }

    if (!this.initialized) {
      window.google.accounts.id.initialize({
        client_id: environment.GOOGLE_CLIENT_ID,
        callback: (response: { credential: string }) => onCredential(response.credential),
      });
      this.initialized = true;
    }

    window.google.accounts.id.renderButton(document.getElementById(elementId), {
      theme: 'outline',
      size: 'large',
      width: 300,
    });
  }
}
