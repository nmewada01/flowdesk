import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IssuesService } from './issues.service';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProjectsService } from '../projects/projects.service';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { IIssueDetail, Permission } from '@flowdesk/shared';

@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/issues')
export class IssuesController {
  constructor(
    private readonly issuesService: IssuesService,
    private readonly projectsService: ProjectsService,
  ) {}

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ISSUES_MANAGE)
  @Post()
  async create(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: CreateIssueDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<IIssueDetail> {
    await this.projectsService.assertMembership(projectId, user.sub);
    return this.issuesService.create(projectId, dto, user.sub);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ISSUES_VIEW)
  @Get()
  async findAll(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.projectsService.assertMembership(projectId, user.sub);
    return this.issuesService.findAllForProject(projectId);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ISSUES_VIEW)
  @Get(':issueId')
  async findOne(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('issueId', ParseIntPipe) issueId: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<IIssueDetail> {
    console.log('projectId: ', projectId);
    console.log('issueId: ', issueId);
    console.log('user: ', user);
    await this.projectsService.assertMembership(projectId, user.sub);
    console.log('in between the functions ===>');
    return this.issuesService.findOne(projectId, issueId);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ISSUES_MANAGE)
  @Patch(':issueId')
  async update(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('issueId', ParseIntPipe) issueId: number,
    @Body() dto: UpdateIssueDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<IIssueDetail> {
    await this.projectsService.assertMembership(projectId, user.sub);
    return this.issuesService.update(projectId, issueId, dto, user.sub);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ISSUES_MANAGE)
  @Delete(':issueId')
  async remove(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('issueId', ParseIntPipe) issueId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.projectsService.assertMembership(projectId, user.sub);
    return this.issuesService.remove(projectId, issueId);
  }
}
