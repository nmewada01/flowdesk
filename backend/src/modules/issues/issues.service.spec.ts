import { IssueStatus } from '@flowdesk/shared';
import { IssuesService } from './issues.service';
import { IssueModel } from './model/issue.model';
import { ProjectModel } from '../projects/models/project.model';
import { ProjectMember } from '../projects/models/project-member.model';
import { BadRequestException, NotFoundException } from '@nestjs/common';

jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

describe('IssuesService', () => {
  const issueModel = {
    findByPk: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn(),
    destroy: jest.fn(),
    count: jest.fn(),
  };
  const projectModel = { findByPk: jest.fn(), increment: jest.fn() };
  const projectMemberModel = { findOne: jest.fn(), findAll: jest.fn() };
  const activityLogService = { recordProjectActivity: jest.fn() };
  const notificationsService = { notifyUser: jest.fn() };
  const boardRealtimeEvents = { publishStatusChanged: jest.fn() };
  let service: IssuesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new IssuesService(
      issueModel as unknown as typeof IssueModel,
      projectModel as unknown as typeof ProjectModel,
      projectMemberModel as unknown as typeof ProjectMember,
      activityLogService as never,
      notificationsService as never,
      boardRealtimeEvents as never,
    );
    projectModel.findByPk.mockResolvedValue({
      projectId: 10,
      name: 'FlowDesk',
      key: 'FD',
    });
    activityLogService.recordProjectActivity.mockResolvedValue(undefined);
    notificationsService.notifyUser.mockResolvedValue(undefined);
    projectModel.increment.mockResolvedValue([[[{ issue_counter: 1 }]], 1]);
    issueModel.destroy.mockResolvedValue(1);
    issueModel.count.mockResolvedValue(0);
  });

  function makeIssue(status: IssueStatus) {
    return {
      issueId: 1,
      projectId: 10,
      issueKey: 'FD-1',
      title: 'Test issue',
      description: null,
      status,
      priority: 'medium',
      assigneeId: null,
      reporterId: 7,
      reporter: { name: 'Reporter' },
      assignee: null,
      dueDate: null,
      completedAt:
        status === 'done' ? new Date('2026-10-01T00:00:00.000Z') : null,
      createdAt: new Date('2026-10-01T00:00:00.000Z'),
      updatedAt: new Date('2026-10-01T00:00:00.000Z'),
      save: jest.fn().mockResolvedValue(undefined),
    };
  }

  it('sets completedAt when an issue moves to done', async () => {
    const issue = makeIssue('in-progress');
    issueModel.findByPk.mockResolvedValue(issue);

    await service.update(10, 1, { status: 'done' }, 7);

    expect(issue.completedAt).toEqual(expect.any(Date));
    expect(issue.save).toHaveBeenCalled();
  });

  it('clears completedAt when an issue moves out of done', async () => {
    const issue = makeIssue('done');
    issueModel.findByPk.mockResolvedValue(issue);

    await service.update(10, 1, { status: 'todo' }, 7);

    expect(issue.completedAt).toBeNull();
    expect(issue.save).toHaveBeenCalled();
  });

  it('creates a project-scoped issue using the atomic counter and notifies its assignee', async () => {
    const project = { projectId: 10, name: 'FlowDesk', key: 'FD' };
    const createdIssue = {
      issueId: 12,
      projectId: 10,
      issueKey: 'FD-6',
      title: 'Fix login',
      description: null,
      status: 'todo',
      priority: 'high',
      assigneeId: 8,
      reporterId: 7,
      reporter: { name: 'Reporter' },
      assignee: { name: 'Assignee' },
      dueDate: null,
      createdAt: new Date('2026-10-01T00:00:00.000Z'),
      updatedAt: new Date('2026-10-01T00:00:00.000Z'),
    };
    projectModel.findByPk.mockResolvedValue(project);
    projectModel.increment.mockResolvedValue([[[{ issue_counter: 6 }]], 1]);
    issueModel.create.mockResolvedValue(createdIssue);
    issueModel.findByPk.mockResolvedValue(createdIssue);

    await expect(
      service.create(
        10,
        { title: 'Fix login', priority: 'high', assigneeId: 8 },
        7,
      ),
    ).resolves.toMatchObject({
      key: 'FD-6',
      projectKey: 'FD',
      assigneeName: 'Assignee',
    });

    expect(projectModel.increment).toHaveBeenCalledWith(
      { issueCounter: 1 },
      { where: { projectId: 10 } },
    );
    expect(issueModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 10,
        issueKey: 'FD-6',
        reporterId: 7,
        assigneeId: 8,
      }),
    );
    expect(notificationsService.notifyUser).toHaveBeenCalledWith(
      8,
      7,
      'You were assigned FD-6',
      expect.objectContaining({ projectId: 10, issueId: 12 }),
    );
  });

  it('fails issue creation when the project does not exist or the counter result is malformed', async () => {
    projectModel.findByPk.mockResolvedValueOnce(null);
    await expect(
      service.create(10, { title: 'Fix' }, 7),
    ).rejects.toBeInstanceOf(NotFoundException);

    projectModel.findByPk.mockResolvedValue({ projectId: 10, key: 'FD' });
    projectModel.increment.mockResolvedValue([[], 1]);
    await expect(service.create(10, { title: 'Fix' }, 7)).rejects.toThrow(
      'Failed to retrieve the updated issue counter',
    );
    expect(issueModel.create).not.toHaveBeenCalled();
  });

  it('rejects issue updates that assign a non-member', async () => {
    issueModel.findByPk.mockResolvedValue(makeIssue('todo'));
    projectMemberModel.findOne.mockResolvedValue(null);

    await expect(
      service.update(10, 1, { assigneeId: 8 }, 7),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(issueModel.findByPk).toHaveBeenCalledTimes(1);
  });

  it('publishes a QA transition and notifies the current assignee', async () => {
    const issue = makeIssue('in-progress');
    issue.assigneeId = 8;
    issueModel.findByPk.mockResolvedValue(issue);
    projectMemberModel.findOne.mockResolvedValue({ userId: 8 });

    await service.update(10, 1, { status: 'qa', assigneeId: 8 }, 7);

    expect(boardRealtimeEvents.publishStatusChanged).toHaveBeenCalledWith({
      projectId: 10,
      issueId: 1,
      status: 'qa',
      updatedBy: 7,
    });
    expect(notificationsService.notifyUser).toHaveBeenCalledWith(
      8,
      7,
      'FD-1 moved to QA',
      expect.objectContaining({ projectId: 10, issueId: 1 }),
    );
  });

  it('rejects an issue lookup from a different project', async () => {
    projectModel.findByPk.mockResolvedValue({ projectId: 10, key: 'FD' });
    issueModel.findByPk.mockResolvedValue({
      ...makeIssue('todo'),
      projectId: 11,
    });

    await expect(service.findOne(10, 1)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('returns zeroed issue stats when the user has no project memberships', async () => {
    projectMemberModel.findAll.mockResolvedValue([]);
    issueModel.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);

    await expect(service.getIssueStatsForUser(7)).resolves.toEqual({
      openIssues: 0,
      inProgressIssues: 0,
      inQaIssues: 0,
      completedIssues: 0,
      assignedToMe: 2,
      overdueIssues: 1,
    });
    expect(issueModel.count).toHaveBeenCalledTimes(2);
  });

  it('returns project counts and rejects deletion when an issue is absent', async () => {
    issueModel.count.mockResolvedValueOnce(3).mockResolvedValueOnce(2);
    await expect(service.getCountsByProject(10)).resolves.toEqual({
      open: 3,
      completed: 2,
    });
    expect(issueModel.destroy).toHaveBeenCalledTimes(0);

    issueModel.destroy.mockResolvedValue(0);
    await expect(service.remove(10, 99)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('merges grouped counts and zero-fills every project and local day', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-10-09T12:00:00.000Z'));
    projectMemberModel.findAll.mockResolvedValue([
      { projectId: 10 },
      { projectId: 11 },
    ]);
    issueModel.findAll
      .mockResolvedValueOnce([
        { projectId: 10, date: '2026-10-09', count: '2' },
      ])
      .mockResolvedValueOnce([
        { projectId: 10, date: '2026-10-08', count: '1' },
      ]);

    try {
      const trend = await service.findIssueTrendForUser(7, 'UTC');

      expect(trend).toHaveLength(28);
      expect(
        trend.find(
          (point) => point.projectId === 10 && point.date === '2026-10-09',
        ),
      ).toEqual({
        date: '2026-10-09',
        projectId: 10,
        created: 2,
        completed: 0,
      });
      expect(
        trend.find(
          (point) => point.projectId === 10 && point.date === '2026-10-08',
        ),
      ).toEqual({
        date: '2026-10-08',
        projectId: 10,
        created: 0,
        completed: 1,
      });
      expect(
        trend.find(
          (point) => point.projectId === 11 && point.date === '2026-10-09',
        ),
      ).toEqual({
        date: '2026-10-09',
        projectId: 11,
        created: 0,
        completed: 0,
      });
      expect(issueModel.findAll).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ bind: { timeZone: 'UTC' } }),
      );
    } finally {
      jest.useRealTimers();
    }
  });
});
