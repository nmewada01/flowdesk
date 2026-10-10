import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { Permission, SettingCategory } from '@flowdesk/shared';
import { SettingsService } from './settings.service';
import { UpdateFeatureSettingDto } from './dto/update-feature-setting.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/interface/identity.interface';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(Permission.ADMIN_MANAGE)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  findAll() {
    return this.settingsService.listAllSettings();
  }

  @Patch(':category')
  update(
    @Param('category') category: string,
    @Body() dto: UpdateFeatureSettingDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.settingsService.updateSettingForCategory(
      category as SettingCategory,
      dto,
      user.sub,
    );
  }
}
