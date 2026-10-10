export interface GoogleIdentityCredentialResponse {
  credential: string;
}

interface GoogleIdentityButtonOptions {
  theme: 'outline';
  size: 'large';
  width: number;
}

interface GoogleIdentityInitializeOptions {
  client_id: string;
  callback: (response: GoogleIdentityCredentialResponse) => void;
}

interface GoogleIdentityApi {
  initialize(options: GoogleIdentityInitializeOptions): void;
  renderButton(element: HTMLElement | null, options: GoogleIdentityButtonOptions): void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: GoogleIdentityApi;
      };
    };
  }
}
