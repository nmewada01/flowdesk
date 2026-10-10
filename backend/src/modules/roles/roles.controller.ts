import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { Permission } from '@flowdesk/shared';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { RolesService } from './roles.service';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get('admin')
  @RequirePermissions(Permission.ROLES_MANAGE)
  listForAdmin() {
    return this.rolesService.listRolesForAdmin();
  }

  @Get('admin/permissions')
  @RequirePermissions(Permission.ROLES_MANAGE)
  listPermissionsForAdmin() {
    return this.rolesService.listPermissionsForAdmin();
  }

  @Patch(':roleId/permissions')
  @RequirePermissions(Permission.ROLES_MANAGE)
  updatePermissions(
    @Param('roleId', ParseIntPipe) roleId: number,
    @Body() dto: UpdateRolePermissionsDto,
    @CurrentUser() actor: JwtPayload,
  ) {
    return this.rolesService.updateRolePermissions(
      roleId,
      dto.permissionIds,
      actor.sub,
    );
  }
}
