import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

type Theme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly isDarkMode = signal(false);

  constructor() {
    const storedTheme = this.document.defaultView?.localStorage.getItem('flowdesk-theme');
    const prefersDark = this.document.defaultView?.matchMedia(
      '(prefers-color-scheme: dark)',
    ).matches;
    this.isDarkMode.set(storedTheme ? storedTheme === 'dark' : !!prefersDark);
    this.document.documentElement.dataset['theme'] = this.isDarkMode() ? 'dark' : 'light';
  }

  toggle(): void {
    const theme: Theme = this.isDarkMode() ? 'light' : 'dark';
    this.isDarkMode.set(theme === 'dark');
    this.document.documentElement.dataset['theme'] = theme;
    this.document.defaultView?.localStorage.setItem('flowdesk-theme', theme);
  }
}
