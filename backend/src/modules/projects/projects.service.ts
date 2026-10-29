import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import {
  IProjectDetail,
  IProjectMember,
  IProjectMemberCandidate,
  IProjectSummary,
} from '@flowdesk/shared';
import { ProjectModel } from './models/project.model';
import { ProjectMember } from './models/project-member.model';
import { UserModel } from '../users/models/user.model';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { IssueModel } from '../issues/model/issue.model';
import { ActivityLogService } from '../activity/activity-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { BoardRealtimeEvents } from '../board-realtime/board-realtime-events.service';

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    @InjectModel(ProjectModel)
    private readonly projectModel: typeof ProjectModel,
    @InjectModel(ProjectMember)
    private readonly projectMemberModel: typeof ProjectMember,
    @InjectModel(IssueModel) private readonly issueModel: typeof IssueModel,
    @InjectModel(UserModel) private readonly userModel: typeof UserModel,
    private readonly activityLogService: ActivityLogService,
    private readonly notificationsService: NotificationsService,
    private readonly boardRealtimeEvents: BoardRealtimeEvents,
  ) {}

  async create(
    dto: CreateProjectDto,
    creatorId: number,
  ): Promise<IProjectDetail> {
    const key = dto.key.toUpperCase();
    console.log('key: ', key);
    const existing = await this.projectModel.findOne({ where: { key } });
    console.log('existing: ', existing);
    if (existing) {
      throw new ConflictException(`A project with key "${key}" already exists`);
    }

    const project = await this.projectModel.create({
      name: dto.name,
      key,
      description: dto.description ?? null,
      status: 'active',
      createdBy: creatorId,
    } as ProjectModel);
    console.log('project: ', project);

    // Creator becomes the first member automatically — otherwise they'd
    // create a project they immediately can't see in "My Projects".
    await project.$add('members', creatorId);

    await this.activityLogService.recordProjectActivity(
      project.projectId,
      creatorId,
      'project_created',
      `created the project ${project.name}`,
      'project',
    );
    this.logger.log(
      `ProjectsService::create::Completed :: ${project.projectId}`,
    );
    return this.toDetail(project, 1);
  }

  async findAllForUser(userId: number): Promise<IProjectSummary[]> {
    const projects = await this.projectModel.findAll({
      include: [{ model: UserModel, where: { userId }, attributes: [] }],
    });

    return Promise.all(
      projects.map(async (project) => {
        const memberCount = await this.projectMemberModel.count({
          where: { projectId: project.projectId },
        });
        return this.toSummary(project, memberCount);
      }),
    );
  }

  async findOne(projectId: number, userId: number): Promise<IProjectDetail> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) throw new NotFoundException('Project not found');

    await this.assertMembership(projectId, userId);

    const memberCount = await this.projectMemberModel.count({
      where: { projectId },
    });
    return this.toDetail(project, memberCount);
  }

  async update(
    projectId: number,
    dto: UpdateProjectDto,
  ): Promise<IProjectDetail> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) throw new NotFoundException('Project not found');

    if (dto.name !== undefined) project.name = dto.name;
    if (dto.description !== undefined) project.description = dto.description;
    if (dto.status !== undefined) project.status = dto.status;
    await project.save();

    const memberCount = await this.projectMemberModel.count({
      where: { projectId },
    });
    return this.toDetail(project, memberCount);
  }

  async remove(projectId: number): Promise<void> {
    const deleted = await this.projectModel.destroy({ where: { projectId } });
    if (!deleted) throw new NotFoundException('Project not found');
  }

  // async addMember(
  //   projectId: number,
  //   userId: number,
  //   activityId: number,
  // ): Promise<void> {
  //   const project = await this.projectModel.findByPk(projectId);
  //   if (!project) throw new NotFoundException('Project not found');
  //   await project.$add('members', userId);
  //   await this.activityLogService.recordProjectActivity(
  //     projectId,
  //     activityId,
  //     'member_added',
  //     'added a new member',
  //   );
  //   await this.notificationsService.notifyUser(
  //     userId,
  //     activityId,
  //     `You were added to ${project.name}`,
  //     { projectId },
  //   );
  // }

  async assertMembership(projectId: number, userId: number): Promise<void> {
    const membership = await this.projectMemberModel.findOne({
      where: { projectId, userId },
    });
    if (!membership)
      throw new ForbiddenException('You are not a member of this project');
  }

  private async toSummary(
    project: ProjectModel,
    memberCount: number,
  ): Promise<IProjectSummary> {
    const [openIssues, completedIssues] = await Promise.all([
      this.issueModel.count({
        where: {
          projectId: project.projectId,
          status: ['todo', 'in-progress', 'qa'],
        },
      }),
      this.issueModel.count({
        where: { projectId: project.projectId, status: 'done' },
      }),
    ]);
    return {
      projectId: project.projectId,
      name: project.name,
      key: project.key,
      description: project.description ?? '',
      status: project.status,
      openIssues,
      completedIssues,
      memberCount,
      lastActivityAt: project.updatedAt.toISOString(),
    };
  }

  private async toDetail(
    project: ProjectModel,
    memberCount: number,
  ): Promise<IProjectDetail> {
    return {
      ...(await this.toSummary(project, memberCount)),
      createdBy: project.createdBy,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    };
  }

  // async getMembers(
  //   projectId: number,
  // ): Promise<{ userId: number; name: string; email: string }[]> {
  //   const project = await this.projectModel.findByPk(projectId, {
  //     include: [UserModel],
  //   });
  //   console.log('project: ', project);
  //   console.log('project members: ', project?.members);
  //   if (!project) throw new NotFoundException('Project not found');
  //   return project.members.map((m) => ({
  //     userId: m.userId,
  //     name: m.name,
  //     email: m.email,
  //   }));
  // }

  async listProjectMembers(projectId: number): Promise<IProjectMember[]> {
    const project = await this.projectModel.findByPk(projectId, {
      include: [UserModel],
    });
    if (!project) throw new NotFoundException('Project not found');

    return project.members
      .map((member) => ({
        userId: member.userId,
        name: member.name,
        username: member.username,
        email: member.email,
        isOwner: member.userId === project.createdBy,
      }))
      .sort(
        (a, b) =>
          Number(b.isOwner) - Number(a.isOwner) || a.name.localeCompare(b.name),
      );
  }

  async searchMemberCandidates(
    projectId: number,
    query: string,
    requestedLimit: number,
  ): Promise<IProjectMemberCandidate[]> {
    await this.findProjectOrFail(projectId);
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 2) return [];

    const memberships = await this.projectMemberModel.findAll({
      where: { projectId },
      attributes: ['userId'],
    });
    const existingUserIds = memberships.map((membership) => membership.userId);
    const escapedQuery = normalizedQuery.replace(
      /[\\%_]/g,
      (character) => `${String.fromCodePoint(92)}${character}`,
    );
    const pattern = `%${escapedQuery}%`;
    const limit = Math.min(Math.max(requestedLimit, 1), 10);
    const users = await this.userModel.findAll({
      where: {
        isActive: true,
        [Op.and]: [
          {
            [Op.or]: [
              { name: { [Op.iLike]: pattern } },
              { email: { [Op.iLike]: pattern } },
            ],
          },
          ...(existingUserIds.length
            ? [{ userId: { [Op.notIn]: existingUserIds } }]
            : []),
        ],
      },
      attributes: ['userId', 'name', 'email'],
      order: [
        ['name', 'ASC'],
        ['userId', 'ASC'],
      ],
      limit,
    });

    return users.map((user) => ({
      userId: user.userId,
      name: user.name,
      email: user.email,
    }));
  }

  async addMemberByUserId(
    projectId: number,
    dto: AddProjectMemberDto,
    actorId: number,
  ): Promise<IProjectMember> {
    const project = await this.findProjectOrFail(projectId);

    const user = await this.userModel.findByPk(dto.userId);
    if (!user)
      throw new NotFoundException('No FlowDesk user found with that ID');

    const existingMembership = await this.projectMemberModel.findOne({
      where: { projectId, userId: user.userId },
    });
    if (existingMembership)
      throw new ConflictException(
        `${user.name} is already a member of this project`,
      );

    await project.$add('members', user.userId);
    await this.activityLogService.recordProjectActivity(
      projectId,
      actorId,
      'member_added',
      `added ${user.name} to the project`,
      'project',
    );
    await this.notificationsService.notifyUser(
      user.userId,
      actorId,
      `You were added to ${project.name}`,
      {
        projectId,
        email: {
          category: 'project',
          action: 'added',
          projectName: project.name,
          entityName: project.name,
        },
      },
    );

    return {
      userId: user.userId,
      name: user.name,
      username: user.username,
      email: user.email,
      isOwner: false,
    };
  }

  async removeMemberFromProject(
    projectId: number,
    memberUserId: number,
    actorId: number,
  ): Promise<void> {
    const project = await this.findProjectOrFail(projectId);

    if (project.createdBy === memberUserId) {
      throw new ForbiddenException('The project owner cannot be removed');
    }
    if (memberUserId === actorId) {
      throw new ForbiddenException(
        'You cannot remove yourself from the project — ask an admin, or leave that to project settings later',
      );
    }

    const removedCount = await this.projectMemberModel.destroy({
      where: { projectId, userId: memberUserId },
    });
    if (!removedCount)
      throw new NotFoundException('That user is not a member of this project');

    this.boardRealtimeEvents.publishMemberRemoved({
      projectId,
      userId: memberUserId,
    });

    await this.issueModel.update(
      { assigneeId: null },
      { where: { projectId, assigneeId: memberUserId } },
    );
    await this.activityLogService.recordProjectActivity(
      projectId,
      actorId,
      'member_removed',
      `removed a member from ${project.name}`,
      'project',
    );
    await this.notificationsService.notifyUser(
      memberUserId,
      actorId,
      `You were removed from ${project.name}`,
      {
        projectId,
        email: {
          category: 'project',
          action: 'removed',
          projectName: project.name,
          entityName: project.name,
        },
      },
    );
  }

  private async findProjectOrFail(projectId: number): Promise<ProjectModel> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }
}
