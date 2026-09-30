import { resolveCommentRecipients } from './comment-recipient-resolver';

describe('resolveCommentRecipients', () => {
  it('notifies the issue reporter for a new comment, not the actor', () => {
    expect(
      resolveCommentRecipients({
        actorId: 2,
        reporterId: 1,
        assigneeId: null,
        parentAuthorId: null,
        mentionedUserIds: [],
      }),
    ).toEqual([{ userId: 1, type: 'comment_created' }]);
  });

  it('notifies the parent author and mentioned users once on replies', () => {
    expect(
      resolveCommentRecipients({
        actorId: 3,
        reporterId: 1,
        assigneeId: 4,
        parentAuthorId: 1,
        mentionedUserIds: [1, 2, 2, 3],
      }),
    ).toEqual([
      { userId: 1, type: 'comment_replied' },
      { userId: 2, type: 'user_mentioned' },
    ]);
  });

  it('does not notify the issue creator about an unrelated reply', () => {
    expect(
      resolveCommentRecipients({
        actorId: 3,
        reporterId: 1,
        assigneeId: 4,
        parentAuthorId: 2,
        mentionedUserIds: [],
      }),
    ).toEqual([{ userId: 2, type: 'comment_replied' }]);
  });

  it('deduplicates reporter, assignee, and mention recipients', () => {
    expect(
      resolveCommentRecipients({
        actorId: 3,
        reporterId: 1,
        assigneeId: 1,
        parentAuthorId: null,
        mentionedUserIds: [1, 2, 2],
      }),
    ).toEqual([
      { userId: 1, type: 'user_mentioned' },
      { userId: 2, type: 'user_mentioned' },
    ]);
  });

  it('notifies the assignee and reporter on a new top-level comment', () => {
    expect(
      resolveCommentRecipients({
        actorId: 3,
        reporterId: 1,
        assigneeId: 2,
        parentAuthorId: null,
        mentionedUserIds: [],
      }),
    ).toEqual([
      { userId: 1, type: 'comment_created' },
      { userId: 2, type: 'comment_created' },
    ]);
  });

  it('does not notify an unrelated project owner for a new top-level comment', () => {
    expect(
      resolveCommentRecipients({
        actorId: 3,
        reporterId: 1,
        assigneeId: null,
        parentAuthorId: null,
        mentionedUserIds: [],
      }),
    ).toEqual([{ userId: 1, type: 'comment_created' }]);
  });

  it('notifies a project owner when explicitly mentioned', () => {
    expect(
      resolveCommentRecipients({
        actorId: 3,
        reporterId: 1,
        assigneeId: null,
        parentAuthorId: null,
        mentionedUserIds: [6],
      }),
    ).toContainEqual({ userId: 6, type: 'user_mentioned' });
  });
});
