import {
  EmailNotificationService,
  renderActivityEmail,
  renderCommentEmail,
} from './email-notification.service';
import { CommentEmailPayload } from './interface/email-notification.types';
import * as nodemailer from 'nodemailer';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const emailPayload: CommentEmailPayload = {
  recipientName: 'John',
  actorName: 'Sarah',
  actorAvatar: null,
  projectId: 7,
  issueId: 123,
  issueKey: 'FD-123',
  issueTitle: 'Login API issue',
  commentId: 456,
  commentContent: '<script>alert("x")</script>',
  parentCommentContent: 'Check authentication',
  mentionedUsers: [],
  notificationType: 'comment_replied',
  isIssueReporter: true,
  timestamp: '2026-10-01T10:00:00.000Z',
};

describe('renderCommentEmail', () => {
  it('renders reply context and a direct comment link', () => {
    const email = renderCommentEmail(emailPayload);

    expect(email.subject).toContain('Sarah replied to your comment');
    expect(email.text).toContain('Hi John');
    expect(email.text).toContain('In reply to: "Check authentication"');
    expect(email.html).toContain('/projects/7/issues/123#comment-456');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).not.toContain('<script>');
  });

  it('uses the mention-specific subject and action text', () => {
    const email = renderCommentEmail({
      ...emailPayload,
      notificationType: 'user_mentioned',
    });

    expect(email.subject).toBe('Sarah mentioned you in "Login API issue"');
    expect(email.text).toContain('Sarah mentioned you in a comment on');
  });

  it('uses the issue-owner activity subject for a new top-level comment', () => {
    const email = renderCommentEmail({
      ...emailPayload,
      notificationType: 'comment_created',
      parentCommentContent: null,
    });

    expect(email.subject).toBe(
      'Sarah commented on your issue "Login API issue"',
    );
  });

  it('does not call an assignee the issue owner', () => {
    const email = renderCommentEmail({
      ...emailPayload,
      notificationType: 'comment_created',
      isIssueReporter: false,
      parentCommentContent: null,
    });

    expect(email.subject).toBe('Sarah commented on issue "Login API issue"');
  });

  it('replaces resolved mention handles with display names', () => {
    const email = renderCommentEmail({
      ...emailPayload,
      commentContent: 'Please review this, @john_doe.',
      mentionNames: { john_doe: 'John Doe' },
    });

    expect(email.text).toContain('Please review this, John Doe.');
    expect(email.html).toContain('Please review this, John Doe.');
    expect(email.text).not.toContain('@john_doe');
  });

  it.each([
    ['added', 'Sarah added you to Atlas'],
    ['removed', 'Sarah removed you from Atlas'],
    ['assigned', 'Sarah assigned you FD-123'],
    ['mentioned', 'Sarah mentioned you in FD-123'],
    ['updated', 'FD-123 was updated'],
  ] as const)('renders the %s activity template', (action, subject) => {
    const email = renderActivityEmail({
      kind: 'activity',
      action,
      recipientName: 'John',
      actorName: 'Sarah',
      entityName:
        action === 'added' || action === 'removed' ? 'Atlas' : 'FD-123',
      projectName: 'Atlas',
      projectId: 7,
      issueId:
        action === 'assigned' || action === 'mentioned' || action === 'updated'
          ? 123
          : undefined,
      detail: '<updated> details',
      timestamp: '2026-10-01T10:00:00.000Z',
    });

    expect(email.subject).toBe(subject);
    expect(email.text).toContain('Hi John');
    expect(email.html).toContain('&lt;updated&gt; details');
    expect(email.html).not.toContain('<updated>');
  });
});

describe('EmailNotificationService transport reuse', () => {
  const originalSmtpHost = process.env.SMTP_HOST;
  const originalEmailFrom = process.env.EMAIL_FROM;
  const originalSmtpPort = process.env.SMTP_PORT;
  const service = new EmailNotificationService();
  const sendMail = jest.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    process.env.SMTP_HOST = 'smtp.example.test';
    process.env.EMAIL_FROM = 'flowdesk@example.test';
    process.env.SMTP_PORT = '587';
    jest.clearAllMocks();
    sendMail.mockResolvedValue(undefined);
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail });
  });

  afterAll(() => {
    if (originalSmtpHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = originalSmtpHost;
    if (originalEmailFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = originalEmailFrom;
    if (originalSmtpPort === undefined) delete process.env.SMTP_PORT;
    else process.env.SMTP_PORT = originalSmtpPort;
  });

  it('creates one configured transporter and reuses it for both email paths', async () => {
    await service.send('john@example.test', emailPayload, 'message-1');
    await service.sendPasswordReset(
      'john@example.test',
      'John',
      'https://example.test/reset',
    );

    expect(nodemailer.createTransport).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledTimes(2);
  });
});
