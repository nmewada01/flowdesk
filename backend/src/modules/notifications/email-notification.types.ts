import { CommentNotificationType } from '../comments/comment-recipient-resolver';

export interface CommentEmailPayload {
  recipientName: string;
  actorName: string;
  actorAvatar: string | null;
  issueId: number;
  projectId: number;
  issueKey: string;
  issueTitle: string;
  commentId: number;
  commentContent: string;
  parentCommentContent: string | null;
  mentionedUsers: string[];
  mentionNames?: Record<string, string>;
  notificationType: CommentNotificationType;
  isIssueReporter?: boolean;
  timestamp: string;
}

export type ActivityEmailAction =
  'added' | 'removed' | 'assigned' | 'mentioned' | 'updated';

export interface ActivityEmailPayload {
  kind: 'activity';
  action: ActivityEmailAction;
  recipientName: string;
  actorName: string;
  entityName: string;
  projectName: string;
  projectId: number;
  issueId?: number;
  detail?: string | null;
  timestamp: string;
}

export type EmailPayload = CommentEmailPayload | ActivityEmailPayload;

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}
