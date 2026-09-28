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
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
