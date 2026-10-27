import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable, Subscription } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class HttpService {
  private readonly http = inject(HttpClient);

  async getRequest<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(url, { withCredentials: true }));
  }

  getRequest$<T>(url: string): Observable<T> {
    return this.http.get<T>(url, { withCredentials: true });
  }

  async postRequest<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const request = this.http.post<T>(url, body, { withCredentials: true });
    if (!signal) {
      return firstValueFrom(request);
    }
    if (signal.aborted) {
      throw new DOMException('The request was cancelled', 'AbortError');
    }

    return new Promise<T>((resolve, reject) => {
      const subscription = new Subscription();
      let settled = false;
      const cleanup = () => {
        signal.removeEventListener('abort', abortRequest);
        subscription?.unsubscribe();
      };
      const abortRequest = () => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        reject(new DOMException('The request was cancelled', 'AbortError'));
      };

      signal.addEventListener('abort', abortRequest, { once: true });
      subscription.add(request.subscribe({
        next: (value) => {
          if (settled) {
            return;
          }
          settled = true;
          cleanup();
          resolve(value);
        },
        error: (error: unknown) => {
          if (settled) {
            return;
          }
          settled = true;
          cleanup();
          reject(error);
        },
      }));
      if (signal.aborted) {
        abortRequest();
      }
    });
  }

  async putRequest<T>(url: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(url, body, { withCredentials: true }));
  }

  async patchRequest<T>(url: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.patch<T>(url, body, { withCredentials: true }));
  }

  async deleteRequest<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(url, { withCredentials: true }));
  }
}
