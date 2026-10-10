import {
  ActivityEmailPayload,
  CommentEmailPayload,
} from './email-notification.interface';

export type {
  ActivityEmailAction,
  ActivityEmailPayload,
  CommentEmailPayload,
} from './email-notification.interface';

export type EmailPayload = CommentEmailPayload | ActivityEmailPayload;
export type { RenderedEmail } from './email-notification.interface';
