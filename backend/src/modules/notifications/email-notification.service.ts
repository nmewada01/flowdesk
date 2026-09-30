import { Injectable, Logger } from '@nestjs/common';
import { inspect } from 'node:util';
import * as nodemailer from 'nodemailer';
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
  notificationType: CommentNotificationType;
  isIssueReporter?: boolean;
  timestamp: string;
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

export function renderCommentEmail(
  payload: CommentEmailPayload,
): RenderedEmail {
  const applicationName = process.env.APPLICATION_NAME ?? 'FlowDesk';
  const issueUrl = `${(process.env.APP_BASE_URL ?? 'http://localhost:4200').replace(/\/$/, '')}/projects/${payload.projectId}/issues/${payload.issueId}#comment-${payload.commentId}`;
  const issueLabel = `${payload.issueKey}: ${payload.issueTitle}`;
  let action: string;
  let subject: string;
  switch (payload.notificationType) {
    case 'comment_replied':
      action = 'replied to your comment on';
      subject = `${payload.actorName} replied to your comment on "${payload.issueTitle}"`;
      break;
    case 'user_mentioned':
      action = 'mentioned you in a comment on';
      subject = `${payload.actorName} mentioned you in "${payload.issueTitle}"`;
      break;
    case 'comment_created':
      if (payload.isIssueReporter) {
        action = 'commented on your issue';
        subject = `${payload.actorName} commented on your issue "${payload.issueTitle}"`;
      } else {
        action = 'commented on an issue';
        subject = `${payload.actorName} commented on issue "${payload.issueTitle}"`;
      }
      break;
  }
  const text = [
    `Hi ${payload.recipientName},`,
    '',
    `${payload.actorName} ${action}:`,
    '',
    issueLabel,
    '',
    `"${payload.commentContent}"`,
    '',
    new Date(payload.timestamp).toLocaleString(),
    '',
    payload.mentionedUsers.length
      ? `Also mentioned: ${payload.mentionedUsers.join(', ')}`
      : '',
    '',
    payload.parentCommentContent
      ? `In reply to: "${payload.parentCommentContent}"\n\n`
      : '',
    `View conversation: ${issueUrl}`,
    '',
    applicationName,
  ]
    .filter(Boolean)
    .join('\n');
  const safe = {
    recipientName: escapeHtml(payload.recipientName),
    actorName: escapeHtml(payload.actorName),
    action: escapeHtml(action),
    issueLabel: escapeHtml(issueLabel),
    commentContent: escapeHtml(payload.commentContent),
    parentCommentContent: payload.parentCommentContent
      ? escapeHtml(payload.parentCommentContent)
      : null,
    applicationName: escapeHtml(applicationName),
    issueUrl: escapeHtml(issueUrl),
    mentionedUsers: payload.mentionedUsers.map(escapeHtml).join(', '),
  };
  const timestamp = escapeHtml(new Date(payload.timestamp).toLocaleString());
  const parentHtml = safe.parentCommentContent
    ? '<p style="color:#5f6368">In reply to: “' +
      safe.parentCommentContent +
      '”</p>'
    : '';
  const mentionsHtml = safe.mentionedUsers
    ? '<p>Also mentioned: ' + safe.mentionedUsers + '</p>'
    : '';
  const html = [
    '<!doctype html><html><body style="font-family:Arial,sans-serif;color:#202124;line-height:1.5">',
    '<p>Hi ',
    safe.recipientName,
    ',</p><p><strong>',
    safe.actorName,
    '</strong> ',
    safe.action,
    ':</p><p><a href="',
    safe.issueUrl,
    '">',
    safe.issueLabel,
    '</a></p>',
    parentHtml,
    '<blockquote style="margin:16px 0;padding:8px 16px;border-left:3px solid #1b7f79;white-space:pre-wrap">',
    safe.commentContent,
    '</blockquote>',
    mentionsHtml,
    '<p style="color:#5f6368;font-size:12px">',
    timestamp,
    '</p><p><a href="',
    safe.issueUrl,
    '" style="display:inline-block;padding:10px 16px;background:#176b66;color:#fff;text-decoration:none;border-radius:4px">View conversation</a></p><p>',
    safe.applicationName,
    '</p></body></html>',
  ].join('');

  return { subject, text, html };
}

@Injectable()
export class EmailNotificationService {
  private readonly logger = new Logger(EmailNotificationService.name);

  isConfigured(): boolean {
    return Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);
  }

  async send(
    to: string,
    payload: CommentEmailPayload,
    messageId: string,
  ): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('SMTP_HOST and EMAIL_FROM must be configured');
    }
    const port = Number(process.env.SMTP_PORT ?? 587);
    const transporter = nodemailer.createTransport({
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
    const email = renderCommentEmail(payload);
    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      messageId,
      ...email,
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
