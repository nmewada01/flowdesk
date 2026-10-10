import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { IComment } from '@flowdesk/shared';
import { IssueModel } from '../issues/model/issue.model';
import { UserModel } from '../users/models/user.model';
import { CreateCommentDto } from './dto/create-comment.dto';
import { ActivityLogService } from '../activity/activity-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CommentModel } from '../comment.model';
import { CommentMentionModel } from './models/comment-mention.model';
import { ProjectMember } from '../projects/models/project-member.model';
import { resolveCommentRecipients } from './comment-recipient-resolver';
import { extractMentionHandles } from './mention-parser';
import { CommentAccessOptions } from './interface/comment-recipient.interface';

@Injectable()
export class CommentsService {
  private readonly logger = new Logger(CommentsService.name);

  constructor(
    @InjectModel(CommentModel)
    private readonly commentModel: typeof CommentModel,
    @InjectModel(IssueModel) private readonly issueModel: typeof IssueModel,
    @InjectModel(UserModel) private readonly userModel: typeof UserModel,
    @InjectModel(ProjectMember)
    private readonly projectMemberModel: typeof ProjectMember,
    @InjectModel(CommentMentionModel)
    private readonly mentionModel: typeof CommentMentionModel,
    @InjectConnection() private readonly sequelize: Sequelize,
    private readonly activityLogService: ActivityLogService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async addCommentToIssue(
    projectId: number,
    issueId: number,
    dto: CreateCommentDto,
    authorId: number,
  ): Promise<IComment> {
    const issue = await this.issueModel.findByPk(issueId);
    if (issue?.projectId !== projectId) {
      throw new NotFoundException('Issue not found');
    }
    const parentComment = dto.parentCommentId
      ? await this.commentModel.findByPk(dto.parentCommentId)
      : null;
    if (dto.parentCommentId && !parentComment) {
      throw new NotFoundException('Parent comment not found');
    }
    if (parentComment && parentComment.issueId !== issueId) {
      throw new BadRequestException('Parent comment must belong to this issue');
    }

    const mentionedUsers = await this.resolveMentions(projectId, dto.body);
    const recipients = resolveCommentRecipients({
      actorId: authorId,
      reporterId: issue.reporterId,
      assigneeId: issue.assigneeId,
      parentAuthorId: parentComment?.authorId ?? null,
      mentionedUserIds: mentionedUsers.map((user) => user.userId),
    });
    const recipientUsers = recipients.length
      ? await this.userModel.findAll({
          where: {
            userId: {
              [Op.in]: recipients.map((recipient) => recipient.userId),
            },
            isActive: true,
          },
          attributes: ['userId', 'name', 'email'],
        })
      : [];
    const activeRecipients = recipients.flatMap((recipient) => {
      const user = recipientUsers.find(
        (candidate) => candidate.userId === recipient.userId,
      );
      return user ? [{ ...recipient, name: user.name, email: user.email }] : [];
    });

    const comment = await this.sequelize.transaction(async (transaction) => {
      const created = await this.commentModel.create(
        {
          issueId,
          authorId,
          parentCommentId: parentComment?.commentId ?? null,
          body: dto.body,
        } as CommentModel,
        { transaction },
      );

      if (mentionedUsers.length) {
        await this.mentionModel.bulkCreate(
          mentionedUsers.map((user) => ({
            commentId: created.commentId,
            mentionedUserId: user.userId,
          })) as CommentMentionModel[],
          { transaction },
        );
      }

      const savedComment = (await this.commentModel.findByPk(
        created.commentId,
        {
          include: [UserModel],
          transaction,
        },
      )) as CommentModel;
      await this.notificationsService.createCommentNotifications(
        {
          actorId: authorId,
          actorName: savedComment.author?.name ?? 'A FlowDesk user',
          projectId,
          issue,
          comment: savedComment,
          parentComment,
          mentionedUsers,
          recipients: activeRecipients,
        },
        transaction,
      );
      return savedComment;
    });

    try {
      await this.activityLogService.recordProjectActivity(
        projectId,
        authorId,
        'comment_added',
        `commented on ${issue.issueKey}`,
        'comment',
      );
    } catch (error) {
      this.logger.error('Could not record comment activity', error);
    }

    return this.toComment(comment);
  }

  async findCommentsForIssue(
    projectId: number,
    issueId: number,
    currentUserId: number,
  ): Promise<IComment[]> {
    const issue = await this.issueModel.findByPk(issueId);
    if (issue?.projectId !== projectId) {
      throw new NotFoundException('Issue not found');
    }

    const comments = await this.commentModel.findAll({
      where: { issueId },
      include: [UserModel],
      order: [['createdAt', 'ASC']],
    });
    const mentions = comments.length
      ? await this.mentionModel.findAll({
          where: {
            commentId: {
              [Op.in]: comments.map((comment) => comment.commentId),
            },
            mentionedUserId: currentUserId,
          },
          attributes: ['commentId'],
        })
      : [];
    const mentionedCommentIds = new Set(
      mentions.map((mention) => mention.commentId),
    );
    return comments.map((comment: CommentModel): IComment =>
      this.toComment(comment, {
        isMentioned: mentionedCommentIds.has(comment.commentId),
        canDelete: comment.authorId === currentUserId,
      }),
    );
  }

  async replyToMentionedComment(
    projectId: number,
    issueId: number,
    parentCommentId: number,
    dto: CreateCommentDto,
    authorId: number,
  ): Promise<IComment> {
    const parent = await this.commentModel.findOne({
      where: { commentId: parentCommentId, issueId },
    });
    if (!parent) throw new NotFoundException('Comment not found');

    const mention = await this.mentionModel.findOne({
      where: { commentId: parentCommentId, mentionedUserId: authorId },
    });
    if (!mention) {
      throw new ForbiddenException(
        'Only a user mentioned in this comment may reply here',
      );
    }

    return this.addCommentToIssue(
      projectId,
      issueId,
      { ...dto, parentCommentId },
      authorId,
    );
  }

  async deleteOwnComment(
    projectId: number,
    issueId: number,
    commentId: number,
    authorId: number,
  ): Promise<void> {
    const issue = await this.issueModel.findByPk(issueId);
    if (issue?.projectId !== projectId)
      throw new NotFoundException('Issue not found');
    const comment = await this.commentModel.findOne({
      where: { commentId, issueId },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorId !== authorId) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await comment.destroy();
  }

  private toComment(
    comment: CommentModel,
    access: CommentAccessOptions = {},
  ): IComment {
    return {
      commentId: comment.commentId,
      issueId: comment.issueId,
      authorId: comment.authorId,
      authorName: comment.author?.name ?? 'Deleted user',
      authorUsername: comment.author?.username ?? '',
      body: comment.body,
      parentCommentId: comment.parentCommentId ?? null,
      isMentioned: access.isMentioned ?? false,
      canDelete: access.canDelete ?? false,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    };
  }

  private async resolveMentions(
    projectId: number,
    body: string,
  ): Promise<UserModel[]> {
    const handles = extractMentionHandles(body);
    if (!handles.length) return [];
    const users = await this.userModel.findAll({
      where: { username: { [Op.in]: handles }, isActive: true },
      attributes: ['userId', 'username', 'name', 'email'],
    });
    const projectMembers = users.length
      ? await this.projectMemberModel.findAll({
          where: {
            projectId,
            userId: { [Op.in]: users.map((user) => user.userId) },
          },
          attributes: ['userId'],
        })
      : [];
    const memberIds = new Set(projectMembers.map((member) => member.userId));
    const eligibleUsers = users.filter((user) => memberIds.has(user.userId));
    if (eligibleUsers.length !== handles.length) {
      throw new BadRequestException(
        'Every mention must reference an active member of this project',
      );
    }
    return eligibleUsers;
  }
}
