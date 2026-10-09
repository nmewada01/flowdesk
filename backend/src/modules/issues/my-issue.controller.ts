import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IssuesService } from './issues.service';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { IIssueDetail } from '@flowdesk/shared';

@UseGuards(JwtAuthGuard)
@Controller('issues')
export class MyIssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @Get('assigned-to-me')
  async findAssignedToUser(
    @CurrentUser() user: JwtPayload,
  ): Promise<IIssueDetail[]> {
    return await this.issuesService.findAssignedToUser(user.sub);
  }

  @Get('stats')
  getMyIssueStats(@CurrentUser() user: JwtPayload) {
    return this.issuesService.getIssueStatsForUser(user.sub);
  }

  @Get('trend')
  findMyIssueTrend(
    @CurrentUser() user: JwtPayload,
    @Query('timeZone') timeZone = 'UTC',
  ) {
    try {
      new Intl.DateTimeFormat('en', { timeZone });
    } catch {
      throw new BadRequestException('Invalid timeZone');
    }
    return this.issuesService.findIssueTrendForUser(user.sub, timeZone);
  }
}
