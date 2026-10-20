import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { EmailOutboxModel } from '../notifications/models/email-outbox.model';
import { PasswordResetToken } from '../auth/models/password-reset-token.model';
import { RefreshToken } from '../auth/models/refresh-token.model';
import { DataRetentionService } from './data-retention.service';

@Module({
  imports: [
    SequelizeModule.forFeature([
      RefreshToken,
      PasswordResetToken,
      EmailOutboxModel,
    ]),
  ],
  providers: [DataRetentionService],
})
export class MaintenanceModule {}
