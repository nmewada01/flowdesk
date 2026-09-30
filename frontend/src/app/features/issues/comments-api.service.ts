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

  async addComment(
    projectId: number,
    issueId: number,
    body: string,
    parentCommentId?: number,
    canManageIssues = true,
  ): Promise<IComment> {
    try {
      const canUseManagerRoute = !parentCommentId || canManageIssues;
      const response = await this.httpService.postRequest<IResponse<IComment>>(
        canUseManagerRoute
          ? COMMENTS_API.BY_ISSUE(projectId, issueId)
          : COMMENTS_API.REPLY(projectId, issueId, parentCommentId),
        canUseManagerRoute ? { body, ...(parentCommentId ? { parentCommentId } : {}) } : { body },
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async deleteComment(projectId: number, issueId: number, commentId: number): Promise<void> {
    try {
      await this.httpService.deleteRequest(COMMENTS_API.DELETE(projectId, issueId, commentId));
    } catch (error) {
      throw getError(error);
    }
  }
}
