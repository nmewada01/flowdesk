export type CommentNotificationType =
  'comment_created' | 'comment_replied' | 'user_mentioned';

export interface CommentRecipientInput {
  actorId: number;
  reporterId: number;
  assigneeId: number | null;
  parentAuthorId: number | null;
  mentionedUserIds: number[];
}

export interface CommentRecipient {
  userId: number;
  type: CommentNotificationType;
}

export interface CommentAccessOptions {
  isMentioned?: boolean;
  canDelete?: boolean;
}
