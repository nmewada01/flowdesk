import {
  CommentNotificationType,
  CommentRecipient,
  CommentRecipientInput,
} from './interface/comment-recipient.interface';
export type {
  CommentNotificationType,
  CommentRecipient,
  CommentRecipientInput,
} from './interface/comment-recipient.interface';

export function resolveCommentRecipients(
  input: CommentRecipientInput,
): CommentRecipient[] {
  const typesByUser = new Map<number, Set<CommentNotificationType>>();
  const add = (userId: number | null, type: CommentNotificationType) => {
    if (userId === null || userId === input.actorId) return;
    const types = typesByUser.get(userId) ?? new Set<CommentNotificationType>();
    types.add(type);
    typesByUser.set(userId, types);
  };

  if (input.parentAuthorId !== null) {
    add(input.parentAuthorId, 'comment_replied');
  } else {
    add(input.reporterId, 'comment_created');
    add(input.assigneeId, 'comment_created');
  }
  for (const userId of input.mentionedUserIds) add(userId, 'user_mentioned');

  return [...typesByUser].map(([userId, types]) => {
    let type: CommentNotificationType = 'comment_created';
    if (types.has('comment_replied')) type = 'comment_replied';
    else if (types.has('user_mentioned')) type = 'user_mentioned';
    return { userId, type };
  });
}
