import { inject, Injectable } from '@angular/core';
import { getError, IAiCapabilities, IIssueDraft, IResponse } from '@flowdesk/shared';
import { HttpService } from '../../../core/services/http.service';
import { AI_API } from '../api-url';

@Injectable({ providedIn: 'root' })
export class AiApiService {
  private readonly httpService = inject(HttpService);

  async findCapabilities(): Promise<IAiCapabilities> {
    try {
      const response = await this.httpService.getRequest<IResponse<IAiCapabilities>>(
        AI_API.CAPABILITIES,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async createIssueDraft(
    projectId: number,
    roughText: string,
    signal?: AbortSignal,
  ): Promise<IIssueDraft> {
    try {
      const response = await this.httpService.postRequest<IResponse<IIssueDraft>>(
        AI_API.ISSUE_DRAFTS(projectId),
        { roughText },
        signal,
      );
      return response.data;
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      throw getError(error);
    }
  }
}
