import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { finalize, retry, take, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ServerWakeService {
  private readonly http = inject(HttpClient);
  readonly isWaking = signal(false);

  wake(): void {
    this.isWaking.set(true);

    this.http
      .get(`${environment.apiUrl}/health/warm`)
      .pipe(
        timeout(70_000),
        retry({ count: 3, delay: 3_000 }),
        take(1),
        finalize(() => this.isWaking.set(false)),
      )
      .subscribe({
        error: () => undefined,
      });
  }
}
