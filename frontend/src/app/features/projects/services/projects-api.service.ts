import { inject, Injectable } from '@angular/core';
import {
  getError,
  ICreateProjectRequest,
  IProjectDetail,
  IProjectMember,
  IProjectMemberCandidate,
  IProjectSummary,
  IResponse,
} from '@flowdesk/shared';
import { HttpService } from '../../../core/services/http.service';
import { PROJECTS_API } from '../api-url';
import { catchError, map, Observable, throwError } from 'rxjs';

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

  async findAllProject(): Promise<IProjectSummary[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IProjectSummary[]>>(
        PROJECTS_API.BASE,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findProjectById(id: number): Promise<IProjectDetail> {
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

  searchMemberCandidates(projectId: number, query: string): Observable<IProjectMemberCandidate[]> {
    const params = new URLSearchParams({ q: query, limit: '10' });
    return this.httpService
      .getRequest$<IResponse<IProjectMemberCandidate[]>>(
        `${PROJECTS_API.SEARCH_MEMBERS(projectId)}?${params.toString()}`,
      )
      .pipe(
        map((response) => response.data),
        catchError((error) => throwError(() => getError(error))),
      );
  }

  async addMemberByUserId(projectId: number, userId: number): Promise<IProjectMember> {
    try {
      const response = await this.httpService.postRequest<IResponse<IProjectMember>>(
        PROJECTS_API.MEMBERS(projectId),
        { userId },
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
