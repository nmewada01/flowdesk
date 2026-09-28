import { inject, Injectable } from '@angular/core';
import {
  getError,
  ICreateProjectRequest,
  IProjectDetail,
  IProjectMember,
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

  async findProjectMembers(projectId: number): Promise<IProjectMember[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IProjectMember[]>>(
        PROJECTS_API.MEMBERS(projectId),
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async addMemberByEmail(projectId: number, email: string): Promise<IProjectMember> {
    try {
      const response = await this.httpService.postRequest<IResponse<IProjectMember>>(
        PROJECTS_API.MEMBERS(projectId),
        { email },
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async removeMemberFromProject(projectId: number, userId: number): Promise<void> {
    try {
      await this.httpService.deleteRequest(PROJECTS_API.MEMBER_BY_ID(projectId, userId));
    } catch (error) {
      throw getError(error);
    }
  }
}
