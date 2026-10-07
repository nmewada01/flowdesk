import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import {
  ActivityType,
  IActivityItem,
  IIssueActivityTrendPoint,
  SettingCategory,
} from '@flowdesk/shared';
import { Op } from 'sequelize';
import { ProjectModel } from '../projects/models/project.model';
import { ProjectMember } from '../projects/models/project-member.model';
import { UserModel } from '../users/models/user.model';
import { ActivityLogModel } from './models/acitivity-log.model';
import { SettingsService } from '../settings/settings.service';

const RECENT_ACTIVITY_LIMIT = 15;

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
  async findRecentActivityForUser(userId: number): Promise<IActivityItem[]> {
    const rows = await this.activityLogModel.findAll({
      include: [
        UserModel,
        {
          model: ProjectModel,
          attributes: ['key'],
          include: [{ model: UserModel, where: { userId }, attributes: [] }],
        },
      ],
      order: [['createdAt', 'DESC']],
      limit: RECENT_ACTIVITY_LIMIT,
    });

    return rows.map((row) => ({
      activityId: row.activityId,
      type: row.activityType,
      actorName: row.actor.name,
      message: row.message,
      projectKey: row.project.key,
      timestamp: row.createdAt.toISOString(),
    }));
  }
}
