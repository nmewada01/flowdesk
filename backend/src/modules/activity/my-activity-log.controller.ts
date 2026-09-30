import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { ActivityLogService } from './activity-log.service';

@UseGuards(JwtAuthGuard)
@Controller('activity')
export class MyActivityController {
  constructor(private readonly activityLogService: ActivityLogService) {}

  @Get('my/trend')
  findMyIssueTrend(@CurrentUser() user: JwtPayload) {
    return this.activityLogService.findIssueTrendForUser(user.sub);
  }

  @Get('my')
  findMine(@CurrentUser() user: JwtPayload) {
    return this.activityLogService.findRecentActivityForUser(user.sub);
  }
}
