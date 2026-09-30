import { inject, Injectable } from '@angular/core';
import { getError, IActivityItem, IIssueActivityTrendPoint, IResponse } from '@flowdesk/shared';
import { ACTIVITY_API } from '../api-url';
import { HttpService } from '../../../core/services/http.service';

@Injectable({ providedIn: 'root' })
export class ActivityApiService {
  private readonly httpService = inject(HttpService);

  async findMine(): Promise<IActivityItem[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IActivityItem[]>>(
        ACTIVITY_API.MY,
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
