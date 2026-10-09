import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ActivityModule } from '../activity/activity.module';
import { AuthModule } from '../auth/auth.module';
import { IssueModel } from '../issues/model/issue.model';
import { RolesModule } from '../roles/roles.module';
import { ProjectMember } from './models/project-member.model';
import { ProjectModel } from './models/project.model';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { UserModel } from '../users/models/user.model';
import { SettingsModule } from '../settings/settings.module';
import { BoardRealtimeEvents } from '../board-realtime/board-realtime-events.service';

@Module({
  imports: [
    SequelizeModule.forFeature([
      ProjectModel,
      ProjectMember,
      IssueModel,
      UserModel,
    ]),
    AuthModule,
    RolesModule,
    ActivityModule,
    NotificationsModule,
    SettingsModule,
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService, BoardRealtimeEvents],
  exports: [ProjectsService, BoardRealtimeEvents],
})
export class ProjectsModule {}
