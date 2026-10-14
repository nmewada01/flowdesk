jest.mock('./comments.service', () => ({
  CommentsService: class CommentsService {},
}));
jest.mock('../projects/projects.service', () => ({
  ProjectsService: class ProjectsService {},
}));
jest.mock('../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../auth/guards/permissions.guard', () => ({
  PermissionsGuard: class PermissionsGuard {},
}));

import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { ProjectsService } from '../projects/projects.service';

describe('CommentsController', () => {
  const commentsService = {
    findCommentsForIssue: jest.fn(),
    addCommentToIssue: jest.fn(),
    replyToMentionedComment: jest.fn(),
    deleteOwnComment: jest.fn(),
  };
  const projectsService = { assertMembership: jest.fn() };
  const user = { sub: 7, email: 'member@example.com', roles: [] };
  let controller: CommentsController;

  beforeEach(() => {
    jest.resetAllMocks();
    projectsService.assertMembership.mockResolvedValue(undefined);
    controller = new CommentsController(
      commentsService as unknown as CommentsService,
      projectsService as unknown as ProjectsService,
    );
  });

  it('scopes comment listing to the authenticated project member', async () => {
    const comments = [{ commentId: 2 }];
    commentsService.findCommentsForIssue.mockResolvedValue(comments);

    await expect(controller.findAll(8, 3, user)).resolves.toBe(comments);
    expect(commentsService.findCommentsForIssue).toHaveBeenCalledWith(8, 3, 7);
  });

  it('creates a comment only after membership is asserted', async () => {
    const dto = { body: 'A comment' };
    const comment = { commentId: 2 };
    commentsService.addCommentToIssue.mockResolvedValue(comment);

    await expect(controller.create(8, 3, dto, user)).resolves.toBe(comment);
    expect(projectsService.assertMembership).toHaveBeenCalledWith(8, 7);
    expect(commentsService.addCommentToIssue).toHaveBeenCalledWith(
      8,
      3,
      dto,
      7,
    );
  });

  it('routes replies and deletions with the authenticated user ID', async () => {
    const dto = { body: 'A reply' };

    await controller.reply(8, 3, 2, dto, user);
    await controller.delete(8, 3, 2, user);

    expect(commentsService.replyToMentionedComment).toHaveBeenCalledWith(
      8,
      3,
      2,
      dto,
      7,
    );
    expect(commentsService.deleteOwnComment).toHaveBeenCalledWith(8, 3, 2, 7);
    expect(projectsService.assertMembership).toHaveBeenCalledTimes(2);
  });
});
