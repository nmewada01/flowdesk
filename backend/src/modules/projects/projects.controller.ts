import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import {
  IProjectMember,
  IProjectMemberCandidate,
  Permission,
} from '@flowdesk/shared';

@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.PROJECTS_MANAGE)
  @Post()
  create(@Body() dto: CreateProjectDto, @CurrentUser() user: JwtPayload) {
    console.log('dto: ', dto);
    console.log('user: ', user);
    return this.projectsService.create(dto, user.sub);
  }

  // No @RequirePermissions here on purpose — this is "the projects I belong
  // to," scoped by membership in the service query, not by role.
  @Get()
  findAll(@CurrentUser() user: JwtPayload) {
    console.log('user: ', user);
    return this.projectsService.findAllForUser(user.sub);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.projectsService.findOne(id, user.sub);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.PROJECTS_MANAGE)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(id, dto);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.PROJECTS_MANAGE)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.remove(id);
  }

  // @UseGuards(PermissionsGuard)
  // @RequirePermissions(Permission.PROJECTS_MANAGE)
  // @Post(':id/members/:userId')
  // addMember(
  //   @Param('id', ParseIntPipe) id: number,
  //   @Param('userId', ParseIntPipe) userId: number,
  //   @CurrentUser() user: JwtPayload,
  // ) {
  //   return this.projectsService.addMember(id, userId, user.sub);
  // }

  // @Get(':id/members')
  // getMembers(@Param('id', ParseIntPipe) id: number) {
  //   return this.projectsService.getMembers(id);
  // }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.PROJECTS_MANAGE)
  @Get(':id/members/search')
  async searchMemberCandidates(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Query('q', new DefaultValuePipe('')) query: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<IProjectMemberCandidate[]> {
    await this.projectsService.assertMembership(id, user.sub);
    return this.projectsService.searchMemberCandidates(id, query, limit);
  }

  @Get(':id/members')
  async listMembers(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.projectsService.assertMembership(id, user.sub);
    return this.projectsService.listProjectMembers(id);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.PROJECTS_MANAGE)
  @Post(':id/members')
  async addMember(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddProjectMemberDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<IProjectMember> {
    await this.projectsService.assertMembership(id, user.sub);
    return this.projectsService.addMemberByUserId(id, dto, user.sub);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.PROJECTS_MANAGE)
  @Delete(':id/members/:userId')
  async removeMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.projectsService.assertMembership(id, user.sub);
    return this.projectsService.removeMemberFromProject(id, userId, user.sub);
  }
}
