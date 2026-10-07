import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthModule } from '../auth/auth.module';
import { ProjectModel } from '../projects/models/project.model';
import { ProjectsModule } from '../projects/projects.module';
import { RolesModule } from '../roles/roles.module';
import { IssuesController } from './issues.controller';
import { IssuesService } from './issues.service';
import { IssueModel } from './model/issue.model';
import { MyIssuesController } from './my-issue.controller';
import { ActivityModule } from '../activity/activity.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectMember } from '../projects/models/project-member.model';
import { BoardRealtimeModule } from '../board-realtime/board-realtime.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    SequelizeModule.forFeature([IssueModel, ProjectModel, ProjectMember]),
    AuthModule,
    ProjectsModule,
    RolesModule,
    ActivityModule,
    NotificationsModule,
    BoardRealtimeModule,
    SettingsModule,
  ],
  controllers: [IssuesController, MyIssuesController],
  providers: [IssuesService],
  exports: [IssuesService],
})
export class IssuesModule {}
