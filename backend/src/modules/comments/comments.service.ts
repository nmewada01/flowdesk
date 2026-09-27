import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IComment } from '@flowdesk/shared';
import { IssueModel } from '../issues/model/issue.model';
import { UserModel } from '../users/models/user.model';
import { CreateCommentDto } from './dto/create-comment.dto';
import { ActivityLogService } from '../activity/activity-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CommentModel } from '../comment.model';

@Injectable()
export class CommentsService {
  constructor(
    @InjectModel(CommentModel)
    private readonly commentModel: typeof CommentModel,
    @InjectModel(IssueModel) private readonly issueModel: typeof IssueModel,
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

    const created = await this.commentModel.create({
      issueId,
      authorId,
      body: dto.body,
    } as CommentModel);
    const comment = (await this.commentModel.findByPk(created.commentId, {
      include: [UserModel],
    })) as CommentModel;

    await this.activityLogService.recordProjectActivity(
      projectId,
      authorId,
      'comment_added',
      `commented on ${issue.issueKey}`,
    );

    // Whoever's watching this issue (assignee + reporter) should hear about
    // a new comment — notifyUser already skips notifying someone about
    // their own action, so this is safe even if the commenter IS one of them.
    const watchers = new Set(
      [issue.assigneeId, issue.reporterId].filter(
        (id): id is number => id !== null,
      ),
    );
    for (const watcherId of watchers) {
      await this.notificationsService.notifyUser(
        watcherId,
        authorId,
        `New comment on ${issue.issueKey}`,
        {
          projectId,
          issueId,
        },
      );
    }

    return this.toComment(comment);
  }

  async findCommentsForIssue(
    projectId: number,
    issueId: number,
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
    return comments.map((comment: CommentModel): IComment =>
      this.toComment(comment),
    );
  }

  private toComment(comment: CommentModel): IComment {
    return {
      commentId: comment.commentId,
      issueId: comment.issueId,
      authorId: comment.authorId,
      authorName: comment.author.name,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    };
  }
}
