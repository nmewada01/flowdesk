export interface ICreateCommentRequest {
  body: string;
  parentCommentId?: number;
}

export interface IComment {
  commentId: number;
  issueId: number;
  authorId: number;
  authorName: string;
  authorUsername: string;
  body: string;
  parentCommentId: number | null;
  isMentioned?: boolean;
  canDelete?: boolean;
  createdAt: string;
  updatedAt: string;
}
