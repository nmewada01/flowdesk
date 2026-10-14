jest.mock('./issues.service', () => ({
  IssuesService: class IssuesService {},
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

import { IssuesController } from './issues.controller';
import { IssuesService } from './issues.service';
import { ProjectsService } from '../projects/projects.service';

describe('IssuesController', () => {
  const issuesService = {
    create: jest.fn(),
    findAllForProject: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const projectsService = { assertMembership: jest.fn() };
  const user = { sub: 7, email: 'member@example.com', roles: [] };
  let controller: IssuesController;

  beforeEach(() => {
    jest.resetAllMocks();
    projectsService.assertMembership.mockResolvedValue(undefined);
    controller = new IssuesController(
      issuesService as unknown as IssuesService,
      projectsService as unknown as ProjectsService,
    );
  });

  it('checks membership before listing project issues', async () => {
    const issues = [{ issueId: 3 }];
    issuesService.findAllForProject.mockResolvedValue(issues);

    await expect(controller.findAll(8, user)).resolves.toBe(issues);
    expect(projectsService.assertMembership).toHaveBeenCalledWith(8, 7);
    expect(issuesService.findAllForProject).toHaveBeenCalledWith(8);
  });

  it('does not create an issue for a non-member', async () => {
    projectsService.assertMembership.mockRejectedValue(new Error('Forbidden'));

    await expect(
      controller.create(8, { title: 'Private' }, user),
    ).rejects.toThrow('Forbidden');
    expect(issuesService.create).not.toHaveBeenCalled();
  });

  it('passes the authenticated user to the issue update service after membership validation', async () => {
    const issue = { issueId: 3 };
    issuesService.update.mockResolvedValue(issue);

    await expect(
      controller.update(8, 3, { status: 'done' } as never, user),
    ).resolves.toBe(issue);
    expect(issuesService.update).toHaveBeenCalledWith(
      8,
      3,
      { status: 'done' },
      7,
    );
  });

  it('checks membership before deleting an issue', async () => {
    await controller.remove(8, 3, user);

    expect(projectsService.assertMembership).toHaveBeenCalledWith(8, 7);
    expect(issuesService.remove).toHaveBeenCalledWith(8, 3);
  });
});
