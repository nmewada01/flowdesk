import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class HttpService {
  private readonly http = inject(HttpClient);

  async getRequest<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(url));
  }

  async postRequest<T>(url: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(url, body));
  }

  async putRequest<T>(url: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(url, body));
  }

  async patchRequest<T>(url: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.patch<T>(url, body));
  }

  async deleteRequest<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(url));
  }
}
