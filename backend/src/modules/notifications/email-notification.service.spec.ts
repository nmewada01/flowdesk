import {
  CommentEmailPayload,
  renderCommentEmail,
} from './email-notification.service';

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
});
