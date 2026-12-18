import { Component, DestroyRef, inject, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterOutlet,
} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OverflowTooltipDirective } from './shared/directives/overflow-tooltip.directive';
import { ServerWakeService } from './core/services/server-wake.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, OverflowTooltipDirective],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class App {
  protected readonly title = signal('frontend');

  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly serverWake = inject(ServerWakeService);
  private showTimer: ReturnType<typeof setTimeout> | undefined;
  isNavigating = signal(false);
  protected readonly isWaking = this.serverWake.isWaking;

  constructor() {
    this.serverWake.wake();

    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.clearShowTimer();
        this.isNavigating.set(false);
        this.showTimer = setTimeout(() => this.isNavigating.set(true), 120);
      } else if (event instanceof NavigationEnd) {
        this.finishNavigationLoading();
      } else if (event instanceof NavigationCancel || event instanceof NavigationError) {
        this.finishNavigationLoading();
      }
    });
  }

  private finishNavigationLoading(): void {
    this.clearShowTimer();
    this.isNavigating.set(false);
  }

  private clearShowTimer(): void {
    if (this.showTimer) clearTimeout(this.showTimer);
  }
}
