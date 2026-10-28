import {
  EmailDeliveryError,
  EmailNotificationService,
  renderActivityEmail,
  renderCommentEmail,
} from './email-notification.service';
import { CommentEmailPayload } from './interface/email-notification.types';
import { Logger } from '@nestjs/common';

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

describe('EmailNotificationService Sendliberty transport', () => {
  const originalApiKey = process.env.SENDLIBERTY_API_KEY;
  const originalEmailFrom = process.env.EMAIL_FROM;
  const originalFetch = global.fetch;
  const service = new EmailNotificationService();
  const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;

  function mockResponse(
    status: number,
    body = '{}',
    headers: Record<string, string> = {},
  ): Response {
    return new Response(body, {
      status,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  }

  beforeEach(() => {
    process.env.SENDLIBERTY_API_KEY = 'test-secret-key';
    process.env.EMAIL_FROM = 'flowdesk@example.test';
    jest.clearAllMocks();
    global.fetch = fetchMock;
    fetchMock.mockResolvedValue(mockResponse(200));
  });

  afterAll(() => {
    if (originalApiKey === undefined) delete process.env.SENDLIBERTY_API_KEY;
    else process.env.SENDLIBERTY_API_KEY = originalApiKey;
    if (originalEmailFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = originalEmailFrom;
    global.fetch = originalFetch;
  });

  it('posts the rendered notification and preserves recipient and content', async () => {
    await service.send('john@example.test', emailPayload, 'message-1');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://sendliberty.com/api/send');
    expect(options).toMatchObject({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'test-secret-key',
      },
    });
    const body = JSON.parse(options?.body as string) as Record<string, unknown>;
    expect(body.from).toBe('flowdesk@example.test');
    expect(body.to).toBe('john@example.test');
    expect(body.subject).toBe(renderCommentEmail(emailPayload).subject);
    expect(body.html).toContain('/projects/7/issues/123#comment-456');
    expect(body.text).toContain('Hi John');
    expect(body).not.toHaveProperty('messageId');
  });

  it('sends password resets through the same provider with text and HTML', async () => {
    await service.sendPasswordReset(
      'john@example.test',
      'John',
      'https://example.test/reset?token=abc',
    );

    const body = JSON.parse(
      fetchMock.mock.calls[0][1]?.body as string,
    ) as Record<string, unknown>;
    expect(body.to).toBe('john@example.test');
    expect(body.subject).toBe('Reset your FlowDesk password');
    expect(body.text).toContain('https://example.test/reset?token=abc');
    expect(body.html).toContain('https://example.test/reset?token=abc');
  });

  it('treats authentication failures as permanent and does not include credentials', async () => {
    fetchMock.mockResolvedValue(mockResponse(401, 'not-json'));

    const error = await service
      .send('john@example.test', emailPayload, 'message-1')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EmailDeliveryError);
    expect(error).toMatchObject({
      category: 'authentication',
      retryable: false,
      httpStatus: 401,
    });
    expect((error as Error).message).not.toContain('test-secret-key');
  });

  it('uses the Retry-After value for rate-limit errors', async () => {
    fetchMock.mockResolvedValue(
      mockResponse(429, 'rate limited', { 'Retry-After': '4' }),
    );

    await expect(
      service.send('john@example.test', emailPayload, 'message-1'),
    ).rejects.toMatchObject({
      category: 'rate_limit',
      retryable: true,
      httpStatus: 429,
      retryAfterMs: 4000,
    });
  });

  it('classifies request timeouts as retryable', async () => {
    const timeout = Object.assign(new Error('timeout'), {
      name: 'TimeoutError',
    });
    fetchMock.mockRejectedValue(timeout);

    await expect(
      service.send('john@example.test', emailPayload, 'message-1'),
    ).rejects.toMatchObject({
      category: 'timeout',
      retryable: true,
    });
  });

  it('classifies provider server errors as retryable', async () => {
    fetchMock.mockResolvedValue(mockResponse(503, '{"message":'));

    await expect(
      service.send('john@example.test', emailPayload, 'message-1'),
    ).rejects.toMatchObject({
      category: 'provider',
      retryable: true,
      httpStatus: 503,
    });
  });

  it('does not treat a malformed successful response as confirmed acceptance', async () => {
    fetchMock.mockResolvedValue(mockResponse(200, 'not-json'));

    await expect(
      service.send('john@example.test', emailPayload, 'message-1'),
    ).rejects.toMatchObject({
      category: 'unexpected',
      retryable: false,
      httpStatus: 200,
    });
  });

  it('handles malformed provider error bodies without logging their contents', async () => {
    fetchMock.mockResolvedValue(
      mockResponse(502, '<html>internal error</html>'),
    );
    const logError = jest.spyOn(Logger.prototype, 'error');

    const error = await service
      .send('john@example.test', emailPayload, 'message-1')
      .catch((caught: unknown) => caught);
    service.logDeliveryFailure(19, error);

    expect(error).toMatchObject({
      category: 'provider',
      httpStatus: 502,
    });
    expect(logError).toHaveBeenCalledWith(
      'Email outbox 19 delivery failed (category=provider status=502)',
    );
    expect(logError.mock.calls.flat().join(' ')).not.toContain(
      'internal error',
    );
    logError.mockRestore();
  });

  it('does not send or expose a missing API key', async () => {
    delete process.env.SENDLIBERTY_API_KEY;
    const logError = jest.spyOn(Logger.prototype, 'error');

    await expect(
      service.send('john@example.test', emailPayload, 'message-1'),
    ).rejects.toMatchObject({
      category: 'configuration',
      retryable: false,
    });
    service.logDeliveryFailure(20, new Error('test-secret-key'));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(logError.mock.calls.flat().join(' ')).not.toContain(
      'test-secret-key',
    );
    logError.mockRestore();
  });
});
