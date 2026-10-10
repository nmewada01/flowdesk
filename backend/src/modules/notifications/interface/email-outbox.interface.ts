import { EmailPayload } from './email-notification.types';

export interface ClaimedEmail {
  email_outbox_id: number;
  recipient_email: string;
  payload: EmailPayload;
  attempts: number;
}
