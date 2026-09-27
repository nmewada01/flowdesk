import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import type { JwtPayload } from '../../common/interface/identity.interface';

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class MyNotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('my')
  findMine(@CurrentUser() user: JwtPayload) {
    return this.notificationsService.findRecentForUser(user.sub);
  }

  @Get('unread-count')
  getUnreadCount(@CurrentUser() user: JwtPayload) {
    return this.notificationsService.getUnreadCount(user.sub);
  }

  @Patch(':id/read')
  async markAsRead(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    await this.notificationsService.markAsRead(id, user.sub);
  }

  @Post('read-all')
  async markAllAsRead(@CurrentUser() user: JwtPayload): Promise<void> {
    await this.notificationsService.markAllAsRead(user.sub);
  }
}
