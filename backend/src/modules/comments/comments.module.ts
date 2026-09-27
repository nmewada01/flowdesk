import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { IssueModel } from '../issues/model/issue.model';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { ActivityModule } from '../activity/activity.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CommentModel } from '../comment.model';
import { RolesModule } from '../roles/roles.module';

@Module({
  imports: [
    SequelizeModule.forFeature([CommentModel, IssueModel]),
    AuthModule,
    ProjectsModule,
    ActivityModule,
    NotificationsModule,
    RolesModule,
  ],
  controllers: [CommentsController],
  providers: [CommentsService],
})
export class CommentsModule {}
