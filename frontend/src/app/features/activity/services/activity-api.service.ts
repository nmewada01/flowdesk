import { inject, Injectable } from '@angular/core';
import { getError, IActivityPage, IIssueActivityTrendPoint, IResponse } from '@flowdesk/shared';
import { ACTIVITY_API } from '../api-url';
import { HttpService } from '../../../core/services/http.service';

@Injectable({ providedIn: 'root' })
export class ActivityApiService {
  private readonly httpService = inject(HttpService);

  async findMine(
    options: {
      cursor?: string;
      projectId?: number | null;
      query?: string;
      type?: string;
    } = {},
  ): Promise<IActivityPage> {
    try {
      const params = new URLSearchParams();
      if (options.cursor) params.set('cursor', options.cursor);
      if (options.projectId !== undefined && options.projectId !== null) {
        params.set('projectId', String(options.projectId));
      }
      if (options.query) params.set('q', options.query);
      if (options.type && options.type !== 'all') params.set('type', options.type);
      const queryString = params.toString();
      const response = await this.httpService.getRequest<IResponse<IActivityPage>>(
        queryString ? `${ACTIVITY_API.MY}?${queryString}` : ACTIVITY_API.MY,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findMyIssueTrend(): Promise<IIssueActivityTrendPoint[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IIssueActivityTrendPoint[]>>(
        ACTIVITY_API.MY_TREND,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }
}
