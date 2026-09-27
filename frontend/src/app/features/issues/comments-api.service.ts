import { inject, Injectable } from '@angular/core';
import { getError, IComment, IResponse } from '@flowdesk/shared';
import { COMMENTS_API } from './api-url';
import { HttpService } from '../../core/services/http.service';

@Injectable({ providedIn: 'root' })
export class CommentsApiService {
  private readonly httpService = inject(HttpService);

  async findAllForIssue(projectId: number, issueId: number): Promise<IComment[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IComment[]>>(
        COMMENTS_API.BY_ISSUE(projectId, issueId),
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async addComment(projectId: number, issueId: number, body: string): Promise<IComment> {
    try {
      const response = await this.httpService.postRequest<IResponse<IComment>>(
        COMMENTS_API.BY_ISSUE(projectId, issueId),
        { body },
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }
}
