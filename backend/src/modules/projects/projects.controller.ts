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
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { IProjectMember } from '@flowdesk/shared';

@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @UseGuards(PermissionsGuard)
  @RequirePermissions('projects:manage')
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
  @RequirePermissions('projects:manage')
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(id, dto);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions('projects:manage')
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.remove(id);
  }

  // @UseGuards(PermissionsGuard)
  // @RequirePermissions('projects:manage')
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

  @Get(':id/members')
  async listMembers(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.projectsService.assertMembership(id, user.sub);
    return this.projectsService.listProjectMembers(id);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions('projects:manage')
  @Post(':id/members')
  async addMember(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddProjectMemberDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<IProjectMember> {
    await this.projectsService.assertMembership(id, user.sub);
    return this.projectsService.addMemberByEmail(id, dto, user.sub);
  }

  @UseGuards(PermissionsGuard)
  @RequirePermissions('projects:manage')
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
