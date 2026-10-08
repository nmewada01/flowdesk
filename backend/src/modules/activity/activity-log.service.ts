import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import {
  ActivityType,
  IActivityItem,
  IActivityPage,
  IIssueActivityTrendPoint,
  SettingCategory,
} from '@flowdesk/shared';
import { col, Op, type WhereOptions, where } from 'sequelize';
import { ProjectModel } from '../projects/models/project.model';
import { ProjectMember } from '../projects/models/project-member.model';
import { UserModel } from '../users/models/user.model';
import { ActivityLogModel } from './models/acitivity-log.model';
import { SettingsService } from '../settings/settings.service';

const MAX_ACTIVITY_LIMIT = 50;

interface RecentActivityQuery {
  cursor?: string;
  limit: number;
  query?: string;
  type?: ActivityType;
  projectId?: string;
}

interface ActivityCursor {
  createdAt: string;
  activityId: number;
}

@Injectable()
export class ActivityLogService {
  constructor(
    @InjectModel(ActivityLogModel)
    private readonly activityLogModel: typeof ActivityLogModel,
    @InjectModel(ProjectMember)
    private readonly projectMemberModel: typeof ProjectMember,
    private readonly settingsService: SettingsService,
  ) {}

  async findIssueTrendForUser(
    userId: number,
  ): Promise<IIssueActivityTrendPoint[]> {
    const memberships = await this.projectMemberModel.findAll({
      where: { userId },
      attributes: ['projectId'],
    });
    const projectIds = memberships.map((membership) => membership.projectId);
    if (projectIds.length === 0) return [];

    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - 13);

    const activities = await this.activityLogModel.findAll({
      attributes: ['projectId', 'activityType', 'createdAt'],
      where: {
        projectId: projectIds,
        activityType: ['issue_created', 'issue_completed'],
        createdAt: { [Op.gte]: since },
      },
    });

    const trend = new Map<string, IIssueActivityTrendPoint>();
    for (const activity of activities) {
      const date = activity.createdAt.toISOString().slice(0, 10);
      const key = `${activity.projectId}:${date}`;
      const point = trend.get(key) ?? {
        date,
        projectId: activity.projectId,
        created: 0,
        completed: 0,
      };
      if (activity.activityType === 'issue_created') point.created += 1;
      if (activity.activityType === 'issue_completed') point.completed += 1;
      trend.set(key, point);
    }

    return [...trend.values()];
  }

  // Called from IssuesService/ProjectsService whenever something worth
  // showing on a timeline happens. Deliberately fire-and-forget from the
  // caller's perspective — a logging failure should never fail the actual
  // operation (creating an issue shouldn't 500 because the activity insert
  // hiccuped), so callers await it but don't need to handle its errors specially.
  async recordProjectActivity(
    projectId: number,
    actorId: number,
    activityType: ActivityType,
    message: string,
    category: SettingCategory,
  ): Promise<void> {
    const isEnabled =
      await this.settingsService.isActivityLoggingEnabled(category);
    if (!isEnabled) return;
    await this.activityLogModel.create({
      projectId,
      actorId,
      activityType,
      message,
    } as ActivityLogModel);
  }

  // Recent activity across every project the given user belongs to —
  // powers the dashboard's "Recent Activity" feed.
  async findRecentActivityForUser(
    userId: number,
    query: RecentActivityQuery,
  ): Promise<IActivityPage> {
    const limit = Math.min(Math.max(query.limit, 1), MAX_ACTIVITY_LIMIT);
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : undefined;
    const projectId = query.projectId ? Number(query.projectId) : undefined;
    if (
      query.projectId &&
      (!Number.isSafeInteger(projectId) || projectId! < 1)
    ) {
      throw new BadRequestException('Invalid project ID');
    }

    const conditions: WhereOptions[] = [];
    if (cursor) {
      const cursorDate = new Date(cursor.createdAt);
      conditions.push({
        [Op.or]: [
          { createdAt: { [Op.lt]: cursorDate } },
          { createdAt: cursorDate, activityId: { [Op.lt]: cursor.activityId } },
        ],
      });
    }
    if (query.type) conditions.push({ activityType: query.type });

    const search = query.query?.trim();
    if (search) {
      const escapedSearch = search.replace(
        /[\\%_]/g,
        (character) => `${String.fromCodePoint(92)}${character}`,
      );
      const pattern = `%${escapedSearch}%`;
      conditions.push({
        [Op.or]: [
          { message: { [Op.iLike]: pattern } },
          where(col('actor.name'), { [Op.iLike]: pattern }),
        ],
      });
    }

    const rows = await this.activityLogModel.findAll({
      where: conditions.length ? { [Op.and]: conditions } : undefined,
      include: [
        { model: UserModel, as: 'actor', attributes: ['name'], required: true },
        {
          model: ProjectModel,
          required: true,
          attributes: ['name', 'key'],
          where: projectId ? { projectId } : undefined,
          include: [
            {
              model: UserModel,
              where: { userId },
              attributes: [],
              required: true,
            },
          ],
        },
      ],
      order: [
        ['createdAt', 'DESC'],
        ['activityId', 'DESC'],
      ],
      limit: limit + 1,
    });

    const hasMore = rows.length > limit;
    const pageRows = rows.slice(0, limit);
    const items: IActivityItem[] = pageRows.map((row) => ({
      activityId: row.activityId,
      type: row.activityType,
      actorName: row.actor.name,
      message: row.message,
      projectName: row.project.name,
      projectKey: row.project.key,
      timestamp: row.createdAt.toISOString(),
    }));

    const last = pageRows.at(-1);
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(
              JSON.stringify({
                createdAt: last.createdAt.toISOString(),
                activityId: last.activityId,
              } satisfies ActivityCursor),
            ).toString('base64url')
          : null,
    };
  }

  private decodeCursor(cursor: string): ActivityCursor {
    try {
      if (!/^[A-Za-z0-9_-]+$/.test(cursor)) {
        throw new Error('Invalid cursor encoding');
      }
      const decoded: unknown = JSON.parse(
        Buffer.from(cursor, 'base64url').toString('utf8'),
      );
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        !('createdAt' in decoded) ||
        !('activityId' in decoded) ||
        typeof decoded.createdAt !== 'string' ||
        !Number.isSafeInteger(decoded.activityId) ||
        (decoded.activityId as number) < 1 ||
        !Number.isFinite(Date.parse(decoded.createdAt))
      ) {
        throw new Error('Invalid cursor payload');
      }
      return decoded as ActivityCursor;
    } catch {
      throw new BadRequestException('Invalid activity cursor');
    }
  }
}
