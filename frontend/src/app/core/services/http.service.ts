import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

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

  async postRequest<T>(url: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(url, body, { withCredentials: true }));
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
