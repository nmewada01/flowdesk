import { resolveEmailTemplate } from './email-template.registry';

describe('resolveEmailTemplate', () => {
  it('selects activity copy and includes the supplied detail', () => {
    expect(
      resolveEmailTemplate({
        kind: 'activity',
        action: 'added',
        recipientName: 'Sam',
        actorName: 'Alex',
        entityName: 'FlowDesk',
        projectName: 'FlowDesk',
        projectId: 4,
        detail: 'A new teammate joined',
        timestamp: '2026-01-01T00:00:00.000Z',
      }),
    ).toEqual({
      subject: 'Alex added you to FlowDesk',
      message: 'Alex added you to the project.',
      contextLabel: 'Project',
      contextValue: 'FlowDesk',
      detail: 'A new teammate joined',
    });
  });

  it('uses reporter-specific comment copy and replaces known mention handles', () => {
    expect(
      resolveEmailTemplate({
        recipientName: 'Sam',
        actorName: 'Alex',
        actorAvatar: null,
        issueId: 3,
        projectId: 4,
        issueKey: 'FD-3',
        issueTitle: 'Review flow',
        commentId: 12,
        commentContent: 'Thanks @sam and @unknown',
        parentCommentContent: null,
        mentionedUsers: [],
        mentionNames: { sam: 'Samantha' },
        notificationType: 'comment_created',
        isIssueReporter: true,
        timestamp: '2026-01-01T00:00:00.000Z',
      }),
    ).toEqual({
      subject: 'Alex commented on your issue "Review flow"',
      message: 'Alex commented on your issue FD-3.',
      contextLabel: 'Issue',
      contextValue: 'FD-3: Review flow',
      quote: 'Thanks Samantha and @unknown',
      parentCommentContent: null,
      mentionedUsers: [],
    });
  });
});
