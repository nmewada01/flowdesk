import { IssueStatus } from '@flowdesk/shared';
import { IssuesService } from './issues.service';
import { IssueModel } from './model/issue.model';
import { ProjectModel } from '../projects/models/project.model';
import { ProjectMember } from '../projects/models/project-member.model';

jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
}));

describe('IssuesService', () => {
  const issueModel = { findByPk: jest.fn(), findAll: jest.fn() };
  const projectModel = { findByPk: jest.fn() };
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
