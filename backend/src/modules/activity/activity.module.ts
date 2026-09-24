import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProjectModel } from '../projects/models/project.model';
import { UserModel } from '../users/models/user.model';
import { ActivityLogService } from './activity-log.service';
import { ActivityLogModel } from './models/acitivity-log.model';
import { MyActivityController } from './my-activity-log.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([ActivityLogModel, ProjectModel, UserModel]),
  ],
  controllers: [MyActivityController],
  providers: [ActivityLogService],
  exports: [ActivityLogService],
})
export class ActivityModule {}
