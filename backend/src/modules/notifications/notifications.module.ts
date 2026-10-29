import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { NotificationModel } from './models/notification.model';
import { EmailOutboxModel } from './models/email-outbox.model';
import { MyNotificationsController } from './my-notifications.controller';
import { NotificationsService } from './notifications.service';
import { EmailNotificationService } from './email-notification.service';
import { EmailOutboxService } from './email-outbox.service';
import { UserModel } from '../users/models/user.model';
import { SettingsModule } from '../settings/settings.module';
import { NotificationRealtimeEvents } from './notification-realtime-events.service';

@Module({
  imports: [
    SequelizeModule.forFeature([
      NotificationModel,
      EmailOutboxModel,
      UserModel,
    ]),
    SettingsModule,
  ],
  controllers: [MyNotificationsController],
  providers: [
    NotificationsService,
    EmailNotificationService,
    EmailOutboxService,
    NotificationRealtimeEvents,
  ],
  exports: [
    NotificationsService,
    EmailNotificationService,
    NotificationRealtimeEvents,
  ],
})
export class NotificationsModule {}
