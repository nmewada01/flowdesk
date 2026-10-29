import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { BoardGateway } from './board.gateway';
import { NotificationsModule } from '../notifications/notifications.module';
import { NotificationsGateway } from '../notifications/notifications.gateway';

@Module({
  imports: [AuthModule, ProjectsModule, NotificationsModule],
  providers: [BoardGateway, NotificationsGateway],
})
export class BoardRealtimeModule {}
