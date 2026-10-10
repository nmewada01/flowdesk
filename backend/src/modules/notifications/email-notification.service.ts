import { Injectable, Logger } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspect } from 'node:util';
import * as ejs from 'ejs';
import * as nodemailer from 'nodemailer';
import {
  ActivityEmailPayload,
  CommentEmailPayload,
  EmailPayload,
  RenderedEmail,
} from './interface/email-notification.types';
import {
  EmailTemplateContent,
  resolveEmailTemplate,
} from './email-template.registry';

const EMAIL_TEMPLATE_PATH = join(
  __dirname,
  'templates',
  'notification-email.ejs',
);
const EMAIL_TEMPLATE = readFileSync(EMAIL_TEMPLATE_PATH, 'utf8');

function renderEmail(
  payload: EmailPayload,
  content: EmailTemplateContent,
  actionUrl: string,
  actionLabel: string,
): RenderedEmail {
  const applicationName = process.env.APPLICATION_NAME ?? 'FlowDesk';
  const view = {
    recipientName: payload.recipientName,
    ...content,
    detail: content.detail ?? '',
    quote: content.quote ?? '',
    parentCommentContent: content.parentCommentContent ?? '',
    mentionedUsers: content.mentionedUsers ?? [],
    timestamp: new Date(payload.timestamp).toLocaleString(),
    actionUrl,
    actionLabel,
    applicationName,
  };
  const text = [
    `Hi ${view.recipientName},`,
    '',
    view.message,
    `${view.contextLabel}: ${view.contextValue}`,
    view.parentCommentContent
      ? `In reply to: "${view.parentCommentContent}"`
      : '',
    view.quote ? `"${view.quote}"` : '',
    view.mentionedUsers.length
      ? `Also mentioned: ${view.mentionedUsers.join(', ')}`
      : '',
    view.detail,
    view.timestamp,
    `${actionLabel}: ${actionUrl}`,
    '',
    applicationName,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    subject: content.subject,
    text,
    html: ejs.render(EMAIL_TEMPLATE, view),
  };
}

export function renderCommentEmail(
  payload: CommentEmailPayload,
): RenderedEmail {
  const baseUrl = (process.env.APP_BASE_URL ?? 'http://localhost:4200').replace(
    /\/$/,
    '',
  );
  const issueUrl = `${baseUrl}/projects/${payload.projectId}/issues/${payload.issueId}#comment-${payload.commentId}`;
  const content = resolveEmailTemplate(payload);
  return renderEmail(payload, content, issueUrl, 'View conversation');
}

export function renderActivityEmail(
  payload: ActivityEmailPayload,
): RenderedEmail {
  const baseUrl = (process.env.APP_BASE_URL ?? 'http://localhost:4200').replace(
    /\/$/,
    '',
  );
  const entityUrl = payload.issueId
    ? `${baseUrl}/projects/${payload.projectId}/issues/${payload.issueId}`
    : `${baseUrl}/projects/${payload.projectId}`;
  const content = resolveEmailTemplate(payload);
  return renderEmail(payload, content, entityUrl, 'View details');
}

@Injectable()
export class EmailNotificationService {
  private readonly logger = new Logger(EmailNotificationService.name);
  private transporter?: nodemailer.Transporter;

  isConfigured(): boolean {
    return Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);
  }

  async send(
    to: string,
    payload: EmailPayload,
    messageId: string,
  ): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('SMTP_HOST and EMAIL_FROM must be configured');
    }
    const transporter = this.getTransporter();
    const email =
      'kind' in payload
        ? renderActivityEmail(payload)
        : renderCommentEmail(payload);
    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      messageId,
      ...email,
    });
  }

  async sendPasswordReset(
    to: string,
    recipientName: string,
    resetUrl: string,
  ): Promise<void> {
    const applicationName = process.env.APPLICATION_NAME ?? 'FlowDesk';
    await this.getTransporter().sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject: `Reset your ${applicationName} password`,
      text: [
        `Hi ${recipientName || 'there'},`,
        '',
        `We received a request to reset your ${applicationName} password.`,
        `Use this one-time link within 20 minutes: ${resetUrl}`,
        '',
        'If you did not request a password reset, you can ignore this email.',
      ].join('\n'),
    });
    console.log('At The End ============>');
  }

  private getTransporter(): nodemailer.Transporter {
    if (!this.isConfigured()) {
      throw new Error('SMTP_HOST and EMAIL_FROM must be configured');
    }
    this.transporter ??= this.createTransporter();
    return this.transporter;
  }

  private createTransporter(): nodemailer.Transporter {
    const port = Number(process.env.SMTP_PORT ?? 587);
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      ...(process.env.SMTP_USER
        ? {
            auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASSWORD ?? '',
            },
          }
        : {}),
    });
  }

  logDeliveryFailure(outboxId: number, error: unknown): void {
    let details: string;
    if (error instanceof Error) {
      details = error.stack ?? error.message;
    } else if (typeof error === 'string') {
      details = error;
    } else {
      details = inspect(error, { depth: 3 });
    }
    this.logger.error(`Email outbox ${outboxId} delivery failed`, details);
  }
}
