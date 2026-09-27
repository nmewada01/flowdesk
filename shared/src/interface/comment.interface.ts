export interface ICreateCommentRequest {
  body: string;
}

export interface IComment {
  commentId: number;
  issueId: number;
  authorId: number;
  authorName: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}
