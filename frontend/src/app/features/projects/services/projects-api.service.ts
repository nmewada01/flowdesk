import { inject, Injectable } from '@angular/core';
import {
  getError,
  ICreateProjectRequest,
  IProjectDetail,
  IProjectSummary,
  IResponse,
} from '@flowdesk/shared';
import { HttpService } from '../../../core/services/http.service';
import { PROJECTS_API } from '../api-url';

@Injectable({ providedIn: 'root' })
export class ProjectsApiService {
  private readonly httpService = inject(HttpService);

  async create(payload: ICreateProjectRequest): Promise<IProjectDetail> {
    try {
      const response = await this.httpService.postRequest<IResponse<IProjectDetail>>(
        PROJECTS_API.BASE,
        payload,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findAll(): Promise<IProjectSummary[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IProjectSummary[]>>(
        PROJECTS_API.BASE,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findOne(id: number): Promise<IProjectDetail> {
    try {
      const response = await this.httpService.getRequest<IResponse<IProjectDetail>>(
        PROJECTS_API.GET_PROJECT_BY_ID(id),
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async getMembers(projectId: number): Promise<{ userId: number; name: string; email: string }[]> {
    try {
      const response = await this.httpService.getRequest<
        IResponse<{ userId: number; name: string; email: string }[]>
      >(`${PROJECTS_API.GET_PROJECT_BY_ID(projectId)}/members`);
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }
}
