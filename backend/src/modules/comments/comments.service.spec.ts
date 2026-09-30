import { BadRequestException } from '@nestjs/common';
import { extractMentionHandles } from './mention-parser';
import { CommentsService } from './comments.service';
import { CommentModel } from '../comment.model';
import { IssueModel } from '../issues/model/issue.model';
import { UserModel } from '../users/models/user.model';
import { ProjectMember } from '../projects/models/project-member.model';
import { CommentMentionModel } from './models/comment-mention.model';
import { Sequelize } from 'sequelize-typescript';

jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

const timestamp = new Date('2026-10-01T10:00:00.000Z');
const issue = {
  issueId: 123,
  projectId: 7,
  issueKey: 'FD-123',
  title: 'Login API issue',
  reporterId: 1,
  assigneeId: 4,
} as IssueModel;

function createService(parent: Partial<CommentModel> | null = null) {
  const actor = {
    userId: 3,
    name: 'Sarah',
    username: 'sarah',
    email: 'sarah@example.com',
  };
  const users = [
    { userId: 1, name: 'John', email: 'john@example.com' },
    { userId: 2, username: 'mike', name: 'Mike', email: 'mike@example.com' },
    { userId: 4, name: 'Assignee', email: 'assignee@example.com' },
    { userId: 5, name: 'Parent author', email: 'parent@example.com' },
    { userId: 6, name: 'Project owner', email: 'owner@example.com' },
  ];
  const savedComment = {
    commentId: 456,
    issueId: issue.issueId,
    authorId: actor.userId,
    author: actor,
    body: '@mike please check this',
    parentCommentId: parent?.commentId ?? null,
    createdAt: timestamp,
    updatedAt: timestamp,
  } as CommentModel;
  const commentModel = {
    create: jest.fn((values: Partial<CommentModel>) => ({
      commentId: 456,
      ...values,
    })),
    findByPk: jest.fn((commentId: number) => {
      if (parent && commentId === parent.commentId) return parent;
      return savedComment;
    }),
    findOne: jest.fn((options: { where: { commentId: number } }) => {
      if (parent && options.where.commentId === parent.commentId) return parent;
      if (options.where.commentId === savedComment.commentId)
        return savedComment;
      return null;
    }),
  };
  const userModel = {
    findAll: jest.fn((options: { where: Record<string, unknown> }) =>
      options.where.username ? [users[1]] : users,
    ),
  };
  const projectMemberModel = {
    findAll: jest.fn(() => [{ userId: 2 }]),
  };
  const mentionModel = {
    bulkCreate: jest.fn(),
    findAll: jest.fn(() => []),
    findOne: jest.fn((options: { where: { mentionedUserId: number } }) =>
      options.where.mentionedUserId === 2
        ? { commentId: parent?.commentId }
        : null,
    ),
  };
  const notificationEvents: unknown[] = [];
  const notificationService = {
    createCommentNotifications: jest.fn((event: unknown) => {
      notificationEvents.push(event);
    }),
  };
  const service = new CommentsService(
    commentModel as unknown as typeof CommentModel,
    { findByPk: jest.fn(() => issue) } as unknown as typeof IssueModel,
    userModel as unknown as typeof UserModel,
    projectMemberModel as unknown as typeof ProjectMember,
    mentionModel as unknown as typeof CommentMentionModel,
    {
      transaction: jest.fn(
        (callback: (transaction: object) => Promise<CommentModel>) =>
          callback({}),
      ),
    } as unknown as Sequelize,
    { recordProjectActivity: jest.fn() } as never,
    notificationService as never,
  );
  return {
    service,
    commentModel,
    mentionModel,
    notificationEvents,
    savedComment,
  };
}

describe('extractMentionHandles', () => {
  it('deduplicates case-insensitive mentions and ignores email addresses', () => {
    expect(
      extractMentionHandles('@Sarah @sarah please email john@flowdesk.com.'),
    ).toEqual(['sarah']);
  });

  it('accepts sentence punctuation after a handle', () => {
    expect(extractMentionHandles('Please ask @mike.')).toEqual(['mike']);
  });

  it('rejects malformed handles', () => {
    expect(() => extractMentionHandles('Please ask @mi-ke')).toThrow(
      BadRequestException,
    );
  });

  it('persists reply parent and sends one event to the parent author plus mentions', async () => {
    const parent = {
      commentId: 12,
      issueId: issue.issueId,
      authorId: 5,
      body: 'Can you investigate?',
    } as CommentModel;
    const { service, commentModel, notificationEvents } = createService(parent);

    await service.addCommentToIssue(
      issue.projectId,
      issue.issueId,
      { body: '@mike please check this', parentCommentId: parent.commentId },
      3,
    );

    expect(commentModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ parentCommentId: parent.commentId }),
      expect.any(Object),
    );
    expect(notificationEvents[0]).toEqual(
      expect.objectContaining({
        recipients: [
          expect.objectContaining({ userId: 5, type: 'comment_replied' }),
          expect.objectContaining({ userId: 2, type: 'user_mentioned' }),
        ],
      }),
    );
  });

  it('rejects a parent comment from a different issue before writing', async () => {
    const parent = {
      commentId: 12,
      issueId: 999,
      authorId: 5,
    } as CommentModel;
    const { service, commentModel } = createService(parent);

    await expect(
      service.addCommentToIssue(
        issue.projectId,
        issue.issueId,
        { body: 'reply', parentCommentId: parent.commentId },
        3,
      ),
    ).rejects.toThrow('Parent comment must belong to this issue');
    expect(commentModel.create).not.toHaveBeenCalled();
  });

  it('allows a mentioned member to reply through the read-only reply path', async () => {
    const parent = {
      commentId: 12,
      issueId: issue.issueId,
      authorId: 5,
      body: 'Please investigate @mike',
    } as CommentModel;
    const { service, commentModel } = createService(parent);

    await service.replyToMentionedComment(
      issue.projectId,
      issue.issueId,
      parent.commentId,
      { body: 'I will look' },
      2,
    );

    expect(commentModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ parentCommentId: parent.commentId }),
      expect.any(Object),
    );
  });

  it('denies replies to a comment that did not mention the caller', async () => {
    const parent = {
      commentId: 12,
      issueId: issue.issueId,
      authorId: 5,
      body: 'Please investigate',
    } as CommentModel;
    const { service, commentModel } = createService(parent);

    await expect(
      service.replyToMentionedComment(
        issue.projectId,
        issue.issueId,
        parent.commentId,
        { body: 'I will look' },
        8,
      ),
    ).rejects.toThrow('Only a user mentioned in this comment may reply here');
    expect(commentModel.create).not.toHaveBeenCalled();
  });

  it('lets a comment author delete their own comment', async () => {
    const { service, savedComment } = createService();
    const destroyComment = jest.fn();
    savedComment.destroy = destroyComment;

    await service.deleteOwnComment(issue.projectId, issue.issueId, 456, 3);

    expect(destroyComment).toHaveBeenCalled();
  });

  it('does not let another project member delete the comment', async () => {
    const { service, savedComment } = createService();
    const destroyComment = jest.fn();
    savedComment.destroy = destroyComment;

    await expect(
      service.deleteOwnComment(issue.projectId, issue.issueId, 456, 8),
    ).rejects.toThrow('You can only delete your own comments');
    expect(destroyComment).not.toHaveBeenCalled();
  });
});
