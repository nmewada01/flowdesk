import { CommentNotificationType } from '../../comments/interface/comment-recipient.interface';
import type { SettingCategory } from '@flowdesk/shared';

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

export interface ActivityEmailPayload {
  kind: 'activity';
  emailCategory?: SettingCategory;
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

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export type ActivityEmailAction =
  'added' | 'removed' | 'assigned' | 'mentioned' | 'updated';
