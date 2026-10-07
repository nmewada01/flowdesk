import { Op } from 'sequelize';
import { ProjectModel } from './models/project.model';
import { ProjectMember } from './models/project-member.model';
import { IssueModel } from '../issues/model/issue.model';
import { UserModel } from '../users/models/user.model';
import { ActivityLogService } from '../activity/activity-log.service';
import { NotificationsService } from '../notifications/notifications.service';

jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

import { ProjectsService } from './projects.service';

describe('ProjectsService member search', () => {
  const projectModel = { findByPk: jest.fn() };
  const projectMemberModel = { findAll: jest.fn() };
  const issueModel = {};
  const userModel = { findAll: jest.fn() };
  const activityLogService = {};
  const notificationsService = {};
  const service = new ProjectsService(
    projectModel as unknown as typeof ProjectModel,
    projectMemberModel as unknown as typeof ProjectMember,
    issueModel as unknown as typeof IssueModel,
    userModel as unknown as typeof UserModel,
    activityLogService as unknown as ActivityLogService,
    notificationsService as unknown as NotificationsService,
  );

  const getUserSearchOptions = (): {
    attributes?: string[];
    limit: number;
    where: Record<PropertyKey, unknown>;
  } => {
    const call = userModel.findAll.mock.calls.at(0) as unknown as [
      {
        attributes?: string[];
        limit: number;
        where: Record<PropertyKey, unknown>;
      },
    ];
    return call[0];
  };

  beforeEach(() => {
    jest.clearAllMocks();
    projectModel.findByPk.mockResolvedValue({ projectId: 4 });
    projectMemberModel.findAll.mockResolvedValue([{ userId: 9 }]);
    userModel.findAll.mockResolvedValue([]);
  });

  it('does not query users for an empty or one-character search', async () => {
    await expect(service.searchMemberCandidates(4, ' a ', 10)).resolves.toEqual(
      [],
    );

    expect(projectMemberModel.findAll).not.toHaveBeenCalled();
    expect(userModel.findAll).not.toHaveBeenCalled();
  });

  it('returns only selector fields and excludes existing members', async () => {
    userModel.findAll.mockResolvedValue([
      {
        userId: 12,
        name: 'Ann Example',
        email: 'ann@example.com',
        passwordHash: 'private',
        provider: 'local',
      },
    ]);

    await expect(
      service.searchMemberCandidates(4, ' ann ', 10),
    ).resolves.toEqual([
      { userId: 12, name: 'Ann Example', email: 'ann@example.com' },
    ]);

    const options = getUserSearchOptions();
    expect(options.attributes).toEqual(['userId', 'name', 'email']);
    expect(options.limit).toBe(10);
    const conditions = options.where[Op.and] as Array<
      Record<PropertyKey, unknown>
    >;
    expect(conditions[1]).toEqual({ userId: { [Op.notIn]: [9] } });
  });

  it('escapes search wildcards and clamps many results to ten', async () => {
    await service.searchMemberCandidates(4, 'ann%_', 100);

    const options = getUserSearchOptions();
    expect(options.limit).toBe(10);
    const conditions = options.where[Op.and] as Array<
      Record<PropertyKey, unknown>
    >;
    const fields = conditions[0][Op.or] as Array<
      Record<string, Record<PropertyKey, string>>
    >;
    expect(fields[0].name[Op.iLike]).toBe('%ann\\%\\_%');
    expect(fields[1].email[Op.iLike]).toBe('%ann\\%\\_%');
  });
});
