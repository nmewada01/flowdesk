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
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { UsersService } from './users.service';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('admin')
  @RequirePermissions(Permission.USERS_MANAGE)
  listForAdmin() {
    return this.usersService.listUsersForAdmin();
  }

  @Patch(':userId/admin')
  @RequirePermissions(Permission.USERS_MANAGE)
  updateForAdmin(
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: UpdateAdminUserDto,
    @CurrentUser() actor: JwtPayload,
  ) {
    return this.usersService.updateAdminUser(userId, dto, actor.sub);
  }
}
