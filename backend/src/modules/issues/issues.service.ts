import {
  ActivityType,
  IIssueDetail,
  IIssueStats,
  IIssueActivityTrendPoint,
  IssueStatus,
} from '@flowdesk/shared';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { col, fn, literal, Op, where } from 'sequelize';
import { ActivityLogService } from '../activity/activity-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProjectMember } from '../projects/models/project-member.model';
import { ProjectModel } from '../projects/models/project.model';
import { UserModel } from '../users/models/user.model';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { IssueModel } from './model/issue.model';
import { BoardRealtimeEvents } from '../board-realtime/board-realtime-events.service';
import { IssueTrendCountRow } from './interface/issues.interface';

const OPEN_ISSUE_STATUSES: IssueStatus[] = ['todo', 'in-progress', 'qa'];

@Injectable()
export class IssuesService {
  private readonly logger = new Logger(IssuesService.name);

  constructor(
    @InjectModel(IssueModel) private readonly issueModel: typeof IssueModel,
    @InjectModel(ProjectModel)
    private readonly projectModel: typeof ProjectModel,
    @InjectModel(ProjectMember)
    private readonly projectMemberModel: typeof ProjectMember,
    private readonly activityLogService: ActivityLogService,
    private readonly notificationsService: NotificationsService,
    private readonly boardRealtimeEvents: BoardRealtimeEvents,
  ) {}

  private async bumpProjectIssueCounter(projectId: number): Promise<number> {
    const [affectedRows] = await this.projectModel.increment(
      { issueCounter: 1 },
      {
        where: { projectId },
      },
    );
    console.log('affectedRows: ', affectedRows);

    const updatedRows = affectedRows as unknown as Array<
      Array<{ issue_counter: number }>
    >;
    const issueCounter = updatedRows[0]?.[0]?.issue_counter;
    if (typeof issueCounter !== 'number') {
      throw new TypeError('Failed to retrieve the updated issue counter');
    }
    return issueCounter;
  }
  async create(
    projectId: number,
    dto: CreateIssueDto,
    reporterId: number,
  ): Promise<IIssueDetail> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) throw new NotFoundException('Project not found');

    // Two people creating issues in the same project at the same instant
    // must never get the same number — a plain "read counter, add 1, write
    // it back" from the app has a race condition. Doing the increment as a
    // single atomic SQL statement, with RETURNING to get the new value in
    // the same round trip, closes that gap regardless of how many requests
    // land concurrently.

    const nextNumber = await this.bumpProjectIssueCounter(projectId);
    console.log('nextNumber: ', nextNumber);
    const issueKey = `${project.key}-${nextNumber}`;
    console.log('issueKey: ', issueKey);

    const issue = await this.issueModel.create({
      projectId,
      issueKey,
      title: dto.title,
      description: dto.description ?? null,
      priority: dto.priority ?? 'medium',
      assigneeId: dto.assigneeId ?? null,
      reporterId,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
    } as IssueModel);

    this.logger.log(`IssuesService::create::Completed :: ${issueKey}`);

    await this.activityLogService.recordProjectActivity(
      projectId,
      reporterId,
      'issue_created',
      `created issue ${issueKey}`,
      'issue',
    );

    console.log('issue: ', issue);
    if (issue.assigneeId) {
      await this.notificationsService.notifyUser(
        issue.assigneeId,
        reporterId,
        `You were assigned ${issueKey}`,
        {
          projectId,
          issueId: issue.issueId,
          email: {
            category: 'assignment',
            action: 'assigned',
            projectName: project.name,
            entityName: issueKey,
          },
        },
      );
    }
    return this.toDetail(await this.reload(issue.issueId), project.key);
  }

  async findAllForProject(projectId: number): Promise<IIssueDetail[]> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) throw new NotFoundException('Project not found');

    const issues = await this.issueModel.findAll({
      where: { projectId },
      include: [
        { model: UserModel, as: 'reporter' },
        { model: UserModel, as: 'assignee' },
      ],
      order: [['createdAt', 'DESC']],
    });

    return issues.map((issue: IssueModel): IIssueDetail =>
      this.toDetail(issue, project.key),
    );
  }

  async findOne(projectId: number, issueId: number): Promise<IIssueDetail> {
    const project = await this.projectModel.findByPk(projectId);
    console.log('project: ', project);
    if (!project) throw new NotFoundException('Project not found');

    const issue = await this.reload(issueId);
    console.log('issue: ', issue);
    if (!issue || issue.projectId !== projectId)
      throw new NotFoundException('Issue not found');
    console.log('ready to go');
    return this.toDetail(issue, project.key);
  }

  async update(
    projectId: number,
    issueId: number,
    dto: UpdateIssueDto,
    actorId: number,
  ): Promise<IIssueDetail> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) throw new NotFoundException('Project not found');

    const issue = await this.issueModel.findByPk(issueId);
    if (!issue || issue.projectId !== projectId)
      throw new NotFoundException('Issue not found');

    if (dto.assigneeId !== undefined && dto.assigneeId !== null) {
      const membership = await this.projectMemberModel.findOne({
        where: { projectId, userId: dto.assigneeId },
      });
      console.log('membership: ', membership);
      if (!membership)
        throw new BadRequestException('Assignee must be a project member');
    }

    const previousStatus = issue.status;
    const previousAssigneeId = issue.assigneeId;

    if (dto.title !== undefined) issue.title = dto.title;
    if (dto.description !== undefined) issue.description = dto.description;
    if (dto.status !== undefined) issue.status = dto.status;
    if (dto.priority !== undefined) issue.priority = dto.priority;
    if (dto.assigneeId !== undefined) issue.assigneeId = dto.assigneeId;
    if (dto.dueDate !== undefined)
      issue.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;
    this.updateCompletionTimestamp(issue, previousStatus);
    await issue.save();

    if (issue.status !== previousStatus) {
      this.boardRealtimeEvents.publishStatusChanged({
        projectId,
        issueId: issue.issueId,
        status: issue.status,
        updatedBy: actorId,
      });
    }

    await this.recordIssueChangeSideEffects(
      project.projectId,
      project.name,
      issue,
      actorId,
      previousStatus,
      previousAssigneeId,
    );
    return this.toDetail(await this.reload(issueId), project.key);
  }

  // Only logs what actually changed — a PATCH that only edits the
  // description shouldn't produce a status-change entry on the timeline.
  private async recordIssueChangeSideEffects(
    projectId: number,
    projectName: string,
    issue: IssueModel,
    actorId: number,
    previousStatus: IssueStatus,
    previousAssigneeId: number | null,
  ): Promise<void> {
    if (issue.status !== previousStatus) {
      const activityType: ActivityType =
        issue.status === 'done'
          ? 'issue_completed'
          : issue.status === 'qa'
            ? 'issue_moved_qa'
            : 'issue_status_changed';
      await this.activityLogService.recordProjectActivity(
        projectId,
        actorId,
        activityType,
        `moved ${issue.issueKey} to ${issue.status}`,
        'assignment',
      );

      if (issue.status === 'qa' && issue.assigneeId) {
        await this.notificationsService.notifyUser(
          issue.assigneeId,
          actorId,
          `${issue.issueKey} moved to QA`,
          {
            projectId,
            issueId: issue.issueId,
            email: {
              category: 'assignment',
              action: 'updated',
              projectName,
              entityName: issue.issueKey,
              detail: `The issue moved to QA.`,
            },
          },
        );
      }
    }

    if (issue.assigneeId !== previousAssigneeId && issue.assigneeId !== null) {
      await this.activityLogService.recordProjectActivity(
        projectId,
        actorId,
        'issue_assigned',
        `assigned ${issue.issueKey}`,
        'issue',
      );
      await this.notificationsService.notifyUser(
        issue.assigneeId,
        actorId,
        `You were assigned ${issue.issueKey}`,
        {
          projectId,
          issueId: issue.issueId,
          email: {
            category: 'assignment',
            action: 'assigned',
            projectName,
            entityName: issue.issueKey,
          },
        },
      );
    }
  }

  async remove(projectId: number, issueId: number): Promise<void> {
    const deleted = await this.issueModel.destroy({
      where: { issueId, projectId },
    });
    if (!deleted) throw new NotFoundException('Issue not found');
  }

  // Powers the dashboard's "My Work" — issues assigned to the user across
  // every project they belong to, not scoped to one project.
  async findAssignedToUser(userId: number): Promise<IIssueDetail[]> {
    const issues = await this.issueModel.findAll({
      where: { assigneeId: userId, status: OPEN_ISSUE_STATUSES },
      include: [
        { model: UserModel, as: 'assignee' },
        { model: UserModel, as: 'reporter' },
        ProjectModel,
      ],
      order: [['dueDate', 'ASC']],
    });

    return issues.map((issue: IssueModel): IIssueDetail =>
      this.toDetail(issue, issue.project.key),
    );
  }

  private updateCompletionTimestamp(
    issue: IssueModel,
    previousStatus: IssueStatus,
  ): void {
    if (issue.status === previousStatus) return;
    if (issue.status === 'done') issue.completedAt = new Date();
    else if (previousStatus === 'done') issue.completedAt = null;
  }

  async findIssueTrendForUser(
    userId: number,
    timeZone: string,
  ): Promise<IIssueActivityTrendPoint[]> {
    const memberships = await this.projectMemberModel.findAll({
      where: { userId },
      attributes: ['projectId'],
    });
    const projectIds = memberships.map((membership) => membership.projectId);
    if (projectIds.length === 0) return [];

    const currentDate = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const start = new Date(`${currentDate}T00:00:00.000Z`);
    start.setUTCDate(start.getUTCDate() - 13);
    const firstDate = start.toISOString().slice(0, 10);
    const dates = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(`${firstDate}T00:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() + index);
      return date.toISOString().slice(0, 10);
    });

    const findCountsByLocalDate = async (
      columnName: 'created_at' | 'completed_at',
    ): Promise<IssueTrendCountRow[]> => {
      const localDate = fn(
        'date',
        fn('timezone', literal('$timeZone'), col(columnName)),
      );
      return (await this.issueModel.findAll({
        attributes: [
          'projectId',
          [localDate, 'date'],
          [fn('count', col('issue_id')), 'count'],
        ],
        where: {
          projectId: projectIds,
          ...(columnName === 'completed_at'
            ? { completedAt: { [Op.ne]: null } }
            : {}),
          [Op.and]: [where(localDate, Op.between, [firstDate, currentDate])],
        },
        group: ['projectId', localDate],
        raw: true,
        bind: { timeZone },
      })) as unknown as IssueTrendCountRow[];
    };

    const [createdRows, completedRows] = await Promise.all([
      findCountsByLocalDate('created_at'),
      findCountsByLocalDate('completed_at'),
    ]);
    const trend = new Map<string, IIssueActivityTrendPoint>();
    for (const projectId of projectIds) {
      for (const date of dates) {
        trend.set(`${projectId}:${date}`, {
          date,
          projectId,
          created: 0,
          completed: 0,
        });
      }
    }

    for (const row of createdRows) {
      const date =
        row.date instanceof Date
          ? row.date.toISOString().slice(0, 10)
          : row.date;
      const point = trend.get(`${row.projectId}:${date}`);
      if (point) point.created = Number(row.count);
    }
    for (const row of completedRows) {
      const date =
        row.date instanceof Date
          ? row.date.toISOString().slice(0, 10)
          : row.date;
      const point = trend.get(`${row.projectId}:${date}`);
      if (point) point.completed = Number(row.count);
    }

    return [...trend.values()];
  }

  async getCountsByProject(
    projectId: number,
  ): Promise<{ open: number; completed: number }> {
    const [open, completed] = await Promise.all([
      this.issueModel.count({
        where: { projectId, status: ['todo', 'in-progress', 'qa'] },
      }),
      this.issueModel.count({ where: { projectId, status: 'done' } }),
    ]);
    return { open, completed };
  }

  private reload(issueId: number): Promise<IssueModel> {
    return this.issueModel.findByPk(issueId, {
      include: [
        { model: UserModel, as: 'reporter' },
        { model: UserModel, as: 'assignee' },
      ],
    }) as Promise<IssueModel>;
  }

  private toDetail(issue: IssueModel, projectKey: string): IIssueDetail {
    const isOverdue =
      !!issue.dueDate &&
      issue.dueDate.getTime() < Date.now() &&
      issue.status !== 'done';
    return {
      issueId: issue.issueId,
      key: issue.issueKey,
      projectId: issue.projectId,
      projectKey,
      title: issue.title,
      description: issue.description,
      status: issue.status,
      priority: issue.priority,
      assigneeId: issue.assigneeId,
      assigneeName: issue.assignee?.name ?? null,
      reporterId: issue.reporterId,
      reporterName: issue.reporter?.name ?? '',
      dueDate: issue.dueDate?.toISOString() ?? null,
      isOverdue,
      createdAt: issue.createdAt.toISOString(),
      updatedAt: issue.updatedAt.toISOString(),
    };
  }

  async getIssueStatsForUser(userId: number): Promise<IIssueStats> {
    const memberships = await this.projectMemberModel.findAll({
      where: { userId },
      attributes: ['projectId'],
    });
    const projectIds = memberships.map((membership) => membership.projectId);

    const [countsByStatus, assignedToMe, overdueIssues] = await Promise.all([
      this.countIssuesByStatus(projectIds),
      this.issueModel.count({
        where: { assigneeId: userId, status: OPEN_ISSUE_STATUSES },
      }),
      this.issueModel.count({
        where: {
          assigneeId: userId,
          status: OPEN_ISSUE_STATUSES,
          dueDate: { [Op.lt]: new Date() },
        },
      }),
    ]);

    return {
      openIssues:
        countsByStatus.todo + countsByStatus['in-progress'] + countsByStatus.qa,
      inProgressIssues: countsByStatus['in-progress'],
      inQaIssues: countsByStatus.qa,
      completedIssues: countsByStatus.done,
      assignedToMe,
      overdueIssues,
    };
  }

  private async countIssuesByStatus(
    projectIds: number[],
  ): Promise<Record<IssueStatus, number>> {
    const counts: Record<IssueStatus, number> = {
      todo: 0,
      'in-progress': 0,
      qa: 0,
      done: 0,
    };
    if (projectIds.length === 0) return counts;

    const rows = await this.issueModel.count({
      where: { projectId: projectIds },
      group: ['status'],
    });
    for (const row of rows) {
      counts[row.status as IssueStatus] = row.count;
    }
    return counts;
  }
}
