import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ejs from 'ejs';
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
const SENDLIBERTY_API_URL = 'https://sendliberty.com/api/send';
const SENDLIBERTY_TIMEOUT_MS = 10_000;

export type EmailDeliveryErrorCategory =
  | 'configuration'
  | 'authentication'
  | 'forbidden'
  | 'validation'
  | 'rate_limit'
  | 'timeout'
  | 'network'
  | 'provider'
  | 'unexpected';

export class EmailDeliveryError extends Error {
  constructor(
    message: string,
    readonly category: EmailDeliveryErrorCategory,
    readonly retryable: boolean,
    readonly httpStatus?: number,
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = EmailDeliveryError.name;
  }
}

function renderEmail(
  payload: EmailPayload,
  content: EmailTemplateContent,
  actionUrl: string,
  actionLabel: string,
  applicationName: string,
): RenderedEmail {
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
  appBaseUrl = 'http://localhost:4200',
  applicationName = 'FlowDesk',
): RenderedEmail {
  const baseUrl = appBaseUrl.replace(/\/$/, '');
  const issueUrl = `${baseUrl}/projects/${payload.projectId}/issues/${payload.issueId}#comment-${payload.commentId}`;
  const content = resolveEmailTemplate(payload);
  return renderEmail(
    payload,
    content,
    issueUrl,
    'View conversation',
    applicationName,
  );
}

export function renderActivityEmail(
  payload: ActivityEmailPayload,
  appBaseUrl = 'http://localhost:4200',
  applicationName = 'FlowDesk',
): RenderedEmail {
  const baseUrl = appBaseUrl.replace(/\/$/, '');
  const entityUrl = payload.issueId
    ? `${baseUrl}/projects/${payload.projectId}/issues/${payload.issueId}`
    : `${baseUrl}/projects/${payload.projectId}`;
  const content = resolveEmailTemplate(payload);
  return renderEmail(
    payload,
    content,
    entityUrl,
    'View details',
    applicationName,
  );
}

@Injectable()
export class EmailNotificationService {
  private readonly logger = new Logger(EmailNotificationService.name);

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.configService.get<string>('SENDLIBERTY_API_KEY')?.trim() &&
      this.configService.get<string>('EMAIL_FROM')?.trim(),
    );
  }

  async send(
    to: string,
    payload: EmailPayload,
    messageId: string,
  ): Promise<void> {
    // Keep the existing method signature; Sendliberty has no documented custom Message-ID field.
    void messageId;
    const appBaseUrl =
      this.configService.get<string>('APP_BASE_URL') ??
      'http://localhost:4200';
    const applicationName =
      this.configService.get<string>('APPLICATION_NAME') ?? 'FlowDesk';
    const email =
      'kind' in payload
        ? renderActivityEmail(payload, appBaseUrl, applicationName)
        : renderCommentEmail(payload, appBaseUrl, applicationName);
    await this.sendThroughProvider(to, email);
  }

  async sendPasswordReset(
    to: string,
    recipientName: string,
    resetUrl: string,
  ): Promise<void> {
    const applicationName =
      this.configService.get<string>('APPLICATION_NAME') ?? 'FlowDesk';
    const greeting = recipientName || 'there';
    const subject = `Reset your ${applicationName} password`;
    const text = [
      `Hi ${greeting},`,
      '',
      `We received a request to reset your ${applicationName} password.`,
      `Use this one-time link within 20 minutes: ${resetUrl}`,
      '',
      'If you did not request a password reset, you can ignore this email.',
    ].join('\n');
    const html = ejs.render(
      [
        '<p>Hi <%= greeting %>,</p>',
        '<p>We received a request to reset your <%= applicationName %> password.</p>',
        '<p>Use this one-time link within 20 minutes: <a href="<%= resetUrl %>"><%= resetUrl %></a></p>',
        '<p>If you did not request a password reset, you can ignore this email.</p>',
      ].join(''),
      { greeting, applicationName, resetUrl },
    );

    await this.sendThroughProvider(to, { subject, text, html });
  }

  logDeliveryFailure(outboxId: number, error: unknown): void {
    const details =
      error instanceof EmailDeliveryError
        ? `category=${error.category}${error.httpStatus ? ` status=${error.httpStatus}` : ''}`
        : `category=unexpected errorType=${error instanceof Error ? error.name : typeof error}`;
    this.logger.error(`Email outbox ${outboxId} delivery failed (${details})`);
  }

  private async sendThroughProvider(
    to: string,
    email: RenderedEmail,
  ): Promise<void> {
    const apiKey = this.configService
      .get<string>('SENDLIBERTY_API_KEY')
      ?.trim();
    const from = this.configService.get<string>('EMAIL_FROM')?.trim();
    if (!apiKey || !from) {
      throw new EmailDeliveryError(
        'SENDLIBERTY_API_KEY and EMAIL_FROM must be configured',
        'configuration',
        false,
      );
    }

    let response: Response;
    try {
      response = await fetch(SENDLIBERTY_API_URL, {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({ from, to, ...email }),
        signal: AbortSignal.timeout(SENDLIBERTY_TIMEOUT_MS),
      });
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError');
      throw new EmailDeliveryError(
        `Sendliberty request failed (${timedOut ? 'timeout' : 'network'})`,
        timedOut ? 'timeout' : 'network',
        true,
      );
    }

    if (response.ok) {
      try {
        await response.json();
      } catch {
        throw new EmailDeliveryError(
          'Sendliberty returned a malformed success response; acceptance is uncertain',
          'unexpected',
          false,
          response.status,
        );
      }
      return;
    }

    const status = response.status;
    const category: EmailDeliveryErrorCategory =
      status === 401
        ? 'authentication'
        : status === 403
          ? 'forbidden'
          : status === 429
            ? 'rate_limit'
            : status === 400 || status === 413
              ? 'validation'
              : status >= 500
                ? 'provider'
                : 'unexpected';
    const retryable = status === 408 || status === 429 || status >= 500;
    const retryAfter = response.headers.get('Retry-After');
    const retryAfterSeconds = retryAfter ? Number(retryAfter) : NaN;
    const retryAfterMs =
      Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0
        ? Math.ceil(retryAfterSeconds * 1000)
        : undefined;

    throw new EmailDeliveryError(
      `Sendliberty rejected the request (category=${category}, status=${status})`,
      category,
      retryable,
      status,
      retryAfterMs,
    );
  }
}
