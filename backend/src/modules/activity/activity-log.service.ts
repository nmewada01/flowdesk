import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ActivityType, IActivityItem } from '@flowdesk/shared';
import { ProjectModel } from '../projects/models/project.model';
import { UserModel } from '../users/models/user.model';
import { ActivityLogModel } from './models/acitivity-log.model';

const RECENT_ACTIVITY_LIMIT = 15;

@Injectable()
export class ActivityLogService {
  constructor(
    @InjectModel(ActivityLogModel)
    private readonly activityLogModel: typeof ActivityLogModel,
  ) {}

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
  ): Promise<void> {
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
