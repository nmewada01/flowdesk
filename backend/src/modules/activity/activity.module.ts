import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProjectModel } from '../projects/models/project.model';
import { ProjectMember } from '../projects/models/project-member.model';
import { UserModel } from '../users/models/user.model';
import { ActivityLogService } from './activity-log.service';
import { ActivityLogModel } from './models/acitivity-log.model';
import { MyActivityController } from './my-activity-log.controller';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      ActivityLogModel,
      ProjectModel,
      ProjectMember,
      UserModel,
    ]),
    SettingsModule,
  ],
  controllers: [MyActivityController],
  providers: [ActivityLogService],
  exports: [ActivityLogService],
})
export class ActivityModule {}
