import { IComment } from '@flowdesk/shared';

export interface CommentThread extends IComment {
  replies: CommentThread[];
}

export interface MentionState {
  editor: 'comment' | 'reply';
  start: number;
  end: number;
  query: string;
  left: number;
  top: number;
}
