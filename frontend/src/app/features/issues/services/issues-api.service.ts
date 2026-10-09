import { inject, Injectable } from '@angular/core';
import {
  getError,
  IResponse,
  IIssueDetail,
  ICreateIssueRequest,
  IUpdateIssueRequest,
  IIssueStats,
  IIssueActivityTrendPoint,
} from '@flowdesk/shared';
import { HttpService } from '../../../core/services/http.service';
import { ISSUES_API } from '../api-url';

@Injectable({ providedIn: 'root' })
export class IssuesApiService {
  private readonly httpService = inject(HttpService);

  async findMine(): Promise<IIssueDetail[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IIssueDetail[]>>(ISSUES_API.MY);
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findAllForProject(projectId: number): Promise<IIssueDetail[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IIssueDetail[]>>(
        ISSUES_API.BY_PROJECT(projectId),
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async create(projectId: number, payload: ICreateIssueRequest): Promise<IIssueDetail> {
    try {
      const response = await this.httpService.postRequest<IResponse<IIssueDetail>>(
        ISSUES_API.BY_PROJECT(projectId),
        payload,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findOne(projectId: number, issueId: number): Promise<IIssueDetail> {
    try {
      const response = await this.httpService.getRequest<IResponse<IIssueDetail>>(
        `${ISSUES_API.BY_PROJECT(projectId)}/${issueId}`,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async update(
    projectId: number,
    issueId: number,
    payload: Partial<IUpdateIssueRequest>,
  ): Promise<IIssueDetail> {
    try {
      const response = await this.httpService.patchRequest<IResponse<IIssueDetail>>(
        `${ISSUES_API.BY_PROJECT(projectId)}/${issueId}`,
        payload,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findMyIssueStats(): Promise<IIssueStats> {
    try {
      const response = await this.httpService.getRequest<IResponse<IIssueStats>>(
        ISSUES_API.MY_STATS,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findMyIssueTrend(): Promise<IIssueActivityTrendPoint[]> {
    try {
      const params = new URLSearchParams({
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      const response = await this.httpService.getRequest<IResponse<IIssueActivityTrendPoint[]>>(
        `${ISSUES_API.MY_TREND}?${params.toString()}`,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }
}
