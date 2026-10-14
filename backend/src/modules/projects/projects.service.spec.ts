import { Op } from 'sequelize';
import { ProjectModel } from './models/project.model';
import { ProjectMember } from './models/project-member.model';
import { IssueModel } from '../issues/model/issue.model';
import { UserModel } from '../users/models/user.model';
import { ActivityLogService } from '../activity/activity-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BoardRealtimeEvents } from '../board-realtime/board-realtime-events.service';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

import { ProjectsService } from './projects.service';

describe('ProjectsService member search', () => {
  const projectModel = {
    findByPk: jest.fn(),
    findOne: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn(),
    destroy: jest.fn(),
  };
  const projectMemberModel = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    count: jest.fn(),
    destroy: jest.fn(),
  };
  const issueModel = { count: jest.fn(), update: jest.fn() };
  const userModel = { findAll: jest.fn(), findByPk: jest.fn() };
  const activityLogService = { recordProjectActivity: jest.fn() };
  const notificationsService = { notifyUser: jest.fn() };
  const boardRealtimeEvents = { publishMemberRemoved: jest.fn() };
  const service = new ProjectsService(
    projectModel as unknown as typeof ProjectModel,
    projectMemberModel as unknown as typeof ProjectMember,
    issueModel as unknown as typeof IssueModel,
    userModel as unknown as typeof UserModel,
    activityLogService as unknown as ActivityLogService,
    notificationsService as unknown as NotificationsService,
    boardRealtimeEvents as unknown as BoardRealtimeEvents,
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
    projectModel.findOne.mockResolvedValue(null);
    projectMemberModel.findAll.mockResolvedValue([{ userId: 9 }]);
    projectMemberModel.findOne.mockResolvedValue(null);
    projectMemberModel.count.mockResolvedValue(1);
    projectMemberModel.destroy.mockResolvedValue(1);
    issueModel.count.mockResolvedValue(0);
    issueModel.update.mockResolvedValue([0]);
    activityLogService.recordProjectActivity.mockResolvedValue(undefined);
    notificationsService.notifyUser.mockResolvedValue(undefined);
    userModel.findAll.mockResolvedValue([]);
  });

  function makeProject(overrides: Record<string, unknown> = {}) {
    return {
      projectId: 4,
      name: 'Atlas',
      key: 'AT',
      description: null,
      status: 'active',
      createdBy: 1,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      $add: jest.fn().mockResolvedValue(undefined),
      save: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  }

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

  it('creates a unique uppercase-key project, adds the creator, and records activity', async () => {
    const project = makeProject({ key: 'AT2' });
    projectModel.create.mockResolvedValue(project);

    await expect(
      service.create({ name: 'Atlas', key: 'at2' }, 7),
    ).resolves.toMatchObject({ projectId: 4, key: 'AT2', memberCount: 1 });

    expect(projectModel.findOne).toHaveBeenCalledWith({
      where: { key: 'AT2' },
    });
    expect(projectModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'AT2', createdBy: 7, description: null }),
    );
    expect(project.$add).toHaveBeenCalledWith('members', 7);
    expect(activityLogService.recordProjectActivity).toHaveBeenCalledWith(
      4,
      7,
      'project_created',
      'created the project Atlas',
      'project',
    );
  });

  it('rejects a duplicate project key without creating a project', async () => {
    projectModel.findOne.mockResolvedValue({ projectId: 99 });

    await expect(
      service.create({ name: 'Atlas', key: 'at' }, 7),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(projectModel.create).not.toHaveBeenCalled();
  });

  it('requires membership when finding a project and denies non-members', async () => {
    projectModel.findByPk.mockResolvedValue(makeProject());
    projectMemberModel.findOne.mockResolvedValue(null);

    await expect(service.findOne(4, 7)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(projectMemberModel.findOne).toHaveBeenCalledWith({
      where: { projectId: 4, userId: 7 },
    });
  });

  it('rejects removing the owner or the acting member', async () => {
    projectModel.findByPk.mockResolvedValue(makeProject({ createdBy: 1 }));

    await expect(
      service.removeMemberFromProject(4, 1, 7),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.removeMemberFromProject(4, 7, 7),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(projectMemberModel.destroy).not.toHaveBeenCalled();
  });

  it('cleans assignments and publishes removal after a member is deleted', async () => {
    projectModel.findByPk.mockResolvedValue(makeProject());

    await service.removeMemberFromProject(4, 9, 7);

    expect(boardRealtimeEvents.publishMemberRemoved).toHaveBeenCalledWith({
      projectId: 4,
      userId: 9,
    });
    expect(issueModel.update).toHaveBeenCalledWith(
      { assigneeId: null },
      { where: { projectId: 4, assigneeId: 9 } },
    );
    expect(notificationsService.notifyUser).toHaveBeenCalledWith(
      9,
      7,
      'You were removed from Atlas',
      expect.objectContaining({ projectId: 4 }),
    );
  });

  it('does not publish a removal for a user who is not a member', async () => {
    projectModel.findByPk.mockResolvedValue(makeProject());
    projectMemberModel.destroy.mockResolvedValue(0);

    await expect(
      service.removeMemberFromProject(4, 9, 7),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(boardRealtimeEvents.publishMemberRemoved).not.toHaveBeenCalled();
    expect(issueModel.update).not.toHaveBeenCalled();
  });

  it('adds a valid non-member and sends activity and notification side effects', async () => {
    const project = makeProject();
    const user = {
      userId: 9,
      name: 'Taylor',
      username: 'taylor',
      email: 'taylor@example.com',
    };
    projectModel.findByPk.mockResolvedValue(project);
    userModel.findByPk.mockResolvedValue(user);
    projectMemberModel.findOne.mockResolvedValue(null);

    await expect(
      service.addMemberByUserId(4, { userId: 9 }, 7),
    ).resolves.toEqual({ ...user, isOwner: false });

    expect(project.$add).toHaveBeenCalledWith('members', 9);
    expect(activityLogService.recordProjectActivity).toHaveBeenCalledWith(
      4,
      7,
      'member_added',
      'added Taylor to the project',
      'project',
    );
    expect(notificationsService.notifyUser).toHaveBeenCalledWith(
      9,
      7,
      'You were added to Atlas',
      expect.objectContaining({ projectId: 4 }),
    );
  });

  it('rejects missing users and duplicate project memberships', async () => {
    projectModel.findByPk.mockResolvedValue(makeProject());
    userModel.findByPk.mockResolvedValueOnce(null).mockResolvedValueOnce({
      userId: 9,
      name: 'Taylor',
    });
    projectMemberModel.findOne.mockResolvedValue({ userId: 9 });

    await expect(
      service.addMemberByUserId(4, { userId: 9 }, 7),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.addMemberByUserId(4, { userId: 9 }, 7),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lists project members with the owner first and names sorted within each group', async () => {
    projectModel.findByPk.mockResolvedValue(
      makeProject({
        members: [
          { userId: 3, name: 'Zoe', username: 'zoe', email: 'zoe@example.com' },
          {
            userId: 1,
            name: 'Owner',
            username: 'owner',
            email: 'owner@example.com',
          },
          {
            userId: 2,
            name: 'Alex',
            username: 'alex',
            email: 'alex@example.com',
          },
        ],
      }),
    );

    await expect(service.listProjectMembers(4)).resolves.toEqual([
      {
        userId: 1,
        name: 'Owner',
        username: 'owner',
        email: 'owner@example.com',
        isOwner: true,
      },
      {
        userId: 2,
        name: 'Alex',
        username: 'alex',
        email: 'alex@example.com',
        isOwner: false,
      },
      {
        userId: 3,
        name: 'Zoe',
        username: 'zoe',
        email: 'zoe@example.com',
        isOwner: false,
      },
    ]);
  });
});
