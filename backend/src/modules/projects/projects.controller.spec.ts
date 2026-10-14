jest.mock('./projects.service', () => ({
  ProjectsService: class ProjectsService {},
}));
jest.mock('../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../auth/guards/permissions.guard', () => ({
  PermissionsGuard: class PermissionsGuard {},
}));

import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

describe('ProjectsController', () => {
  const projectsService = {
    findAllForUser: jest.fn(),
    assertMembership: jest.fn(),
    searchMemberCandidates: jest.fn(),
    listProjectMembers: jest.fn(),
    addMemberByUserId: jest.fn(),
    removeMemberFromProject: jest.fn(),
  };
  const user = { sub: 7, email: 'owner@example.com', roles: [] };
  let controller: ProjectsController;

  beforeEach(() => {
    jest.resetAllMocks();
    projectsService.assertMembership.mockResolvedValue(undefined);
    controller = new ProjectsController(
      projectsService as unknown as ProjectsService,
    );
  });

  it('lists projects for the authenticated user', () => {
    const projects = [{ projectId: 8 }];
    projectsService.findAllForUser.mockReturnValue(projects);

    expect(controller.findAll(user)).toBe(projects);
    expect(projectsService.findAllForUser).toHaveBeenCalledWith(7);
  });

  it('asserts membership before searching candidates or listing members', async () => {
    projectsService.searchMemberCandidates.mockResolvedValue([]);
    projectsService.listProjectMembers.mockResolvedValue([]);

    await controller.searchMemberCandidates(8, user, 'jo', 5);
    await controller.listMembers(8, user);

    expect(projectsService.assertMembership).toHaveBeenNthCalledWith(1, 8, 7);
    expect(projectsService.assertMembership).toHaveBeenNthCalledWith(2, 8, 7);
    expect(projectsService.searchMemberCandidates).toHaveBeenCalledWith(
      8,
      'jo',
      5,
    );
  });

  it('does not add a member when the acting user is not a project member', async () => {
    projectsService.assertMembership.mockRejectedValue(new Error('Forbidden'));

    await expect(controller.addMember(8, { userId: 9 }, user)).rejects.toThrow(
      'Forbidden',
    );
    expect(projectsService.addMemberByUserId).not.toHaveBeenCalled();
  });

  it('checks membership before removing another member', async () => {
    await controller.removeMember(8, 9, user);

    expect(projectsService.assertMembership).toHaveBeenCalledWith(8, 7);
    expect(projectsService.removeMemberFromProject).toHaveBeenCalledWith(
      8,
      9,
      7,
    );
  });
});
