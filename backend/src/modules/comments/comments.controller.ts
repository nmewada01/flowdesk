import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProjectsService } from '../projects/projects.service';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { IComment, Permission } from '@flowdesk/shared';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('projects/:projectId/issues/:issueId/comments')
export class CommentsController {
  constructor(
    private readonly commentsService: CommentsService,
    private readonly projectsService: ProjectsService,
  ) {}

  @RequirePermissions(Permission.ISSUES_VIEW)
  @Get()
  async findAll(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('issueId', ParseIntPipe) issueId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.projectsService.assertMembership(projectId, user.sub);
    return this.commentsService.findCommentsForIssue(
      projectId,
      issueId,
      user.sub,
    );
  }

  // ISSUES_MANAGE (not ISSUES_VIEW) on purpose — viewers can read
  // discussions but shouldn't be able to add to them, same split as
  // issue creation/updates.
  @RequirePermissions(Permission.ISSUES_MANAGE)
  @Post()
  async create(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('issueId', ParseIntPipe) issueId: number,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<IComment> {
    await this.projectsService.assertMembership(projectId, user.sub);
    return this.commentsService.addCommentToIssue(
      projectId,
      issueId,
      dto,
      user.sub,
    );
  }

  @RequirePermissions(Permission.ISSUES_VIEW)
  @Post(':commentId/replies')
  async reply(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('issueId', ParseIntPipe) issueId: number,
    @Param('commentId', ParseIntPipe) commentId: number,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<IComment> {
    await this.projectsService.assertMembership(projectId, user.sub);
    return this.commentsService.replyToMentionedComment(
      projectId,
      issueId,
      commentId,
      dto,
      user.sub,
    );
  }

  @RequirePermissions(Permission.ISSUES_VIEW)
  @Delete(':commentId')
  async delete(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('issueId', ParseIntPipe) issueId: number,
    @Param('commentId', ParseIntPipe) commentId: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    await this.projectsService.assertMembership(projectId, user.sub);
    await this.commentsService.deleteOwnComment(
      projectId,
      issueId,
      commentId,
      user.sub,
    );
  }
}
