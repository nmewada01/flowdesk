import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { ActivityType } from '@flowdesk/shared';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { ActivityLogService } from './activity-log.service';

@UseGuards(JwtAuthGuard)
@Controller('activity')
export class MyActivityController {
  constructor(private readonly activityLogService: ActivityLogService) {}

  @Get('trend')
  findMyIssueTrend(@CurrentUser() user: JwtPayload) {
    return this.activityLogService.findIssueTrendForUser(user.sub);
  }

  @Get()
  findMine(
    @CurrentUser() user: JwtPayload,
    @Query('cursor') cursor?: string,
    @Query('limit', new DefaultValuePipe(15), ParseIntPipe) limit = 15,
    @Query('q') query?: string,
    @Query('type') type?: ActivityType,
    @Query('projectId') projectId?: string,
  ) {
    return this.activityLogService.findRecentActivityForUser(user.sub, {
      cursor,
      limit,
      query,
      type,
      projectId,
    });
  }
}
