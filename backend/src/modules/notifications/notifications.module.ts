import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { NotificationModel } from './models/notification.model';
import { EmailOutboxModel } from './models/email-outbox.model';
import { MyNotificationsController } from './my-notifications.controller';
import { NotificationsService } from './notifications.service';
import { EmailNotificationService } from './email-notification.service';
import { EmailOutboxService } from './email-outbox.service';
import { UserModel } from '../users/models/user.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      NotificationModel,
      EmailOutboxModel,
      UserModel,
    ]),
  ],
  controllers: [MyNotificationsController],
  providers: [
    NotificationsService,
    EmailNotificationService,
    EmailOutboxService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
