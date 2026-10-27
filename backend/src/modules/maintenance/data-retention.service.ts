import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Op } from 'sequelize';
import { EmailOutboxModel } from '../notifications/models/email-outbox.model';
import { PasswordResetToken } from '../auth/models/password-reset-token.model';
import { RefreshToken } from '../auth/models/refresh-token.model';
import { AiUsageLogModel } from '../ai/models/ai-usage-log.model';
import {
  DATA_RETENTION_DAYS,
  MILLISECONDS_PER_DAY,
} from '../../common/interface/ai.interface';

@Injectable()
export class DataRetentionService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DataRetentionService.name);

  constructor(
    @InjectModel(RefreshToken)
    private readonly refreshTokenModel: typeof RefreshToken,
    @InjectModel(PasswordResetToken)
    private readonly passwordResetTokenModel: typeof PasswordResetToken,
    @InjectModel(EmailOutboxModel)
    private readonly emailOutboxModel: typeof EmailOutboxModel,
    @InjectModel(AiUsageLogModel)
    private readonly aiUsageLogModel: typeof AiUsageLogModel,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.runDataRetentionCleanup();
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async runDailyDataRetentionCleanup(): Promise<void> {
    await this.runDataRetentionCleanup();
  }

  private async runDataRetentionCleanup(): Promise<void> {
    const now = new Date();
    const revokedRefreshTokenCutoff = new Date(
      now.getTime() -
        DATA_RETENTION_DAYS.REVOKED_REFRESH_TOKEN * MILLISECONDS_PER_DAY,
    );
    const sentEmailCutoff = new Date(
      now.getTime() - DATA_RETENTION_DAYS.SENT_EMAIL * MILLISECONDS_PER_DAY,
    );
    const aiUsageCutoff = new Date(
      now.getTime() - DATA_RETENTION_DAYS.AI_USAGE * MILLISECONDS_PER_DAY,
    );

    const cleanupTasks = [
      {
        description: 'expired or old revoked refresh tokens',
        cleanup: () =>
          this.refreshTokenModel.destroy({
            where: {
              [Op.or]: [
                { expiresAt: { [Op.lt]: now } },
                {
                  revoked: true,
                  createdAt: { [Op.lt]: revokedRefreshTokenCutoff },
                },
              ],
            },
          }),
      },
      {
        description: 'expired or used password reset tokens',
        cleanup: () =>
          this.passwordResetTokenModel.destroy({
            where: {
              [Op.or]: [
                { expiresAt: { [Op.lt]: now } },
                { usedAt: { [Op.not]: null } },
              ],
            },
          }),
      },
      {
        description: `sent email outbox rows older than ${DATA_RETENTION_DAYS.SENT_EMAIL} days`,
        cleanup: () =>
          this.emailOutboxModel.destroy({
            where: { sentAt: { [Op.lt]: sentEmailCutoff } },
          }),
      },
      {
        description: `AI usage rows older than ${DATA_RETENTION_DAYS.AI_USAGE} days`,
        cleanup: () =>
          this.aiUsageLogModel.destroy({
            where: { createdAt: { [Op.lt]: aiUsageCutoff } },
          }),
      },
    ];

    await Promise.all(
      cleanupTasks.map(async ({ description, cleanup }) => {
        try {
          const deletedRows = await cleanup();
          this.logger.log(`Removed ${deletedRows} ${description}.`);
        } catch (error) {
          const errorStack =
            error instanceof Error ? error.stack : String(error);
          this.logger.error(`Failed to remove ${description}.`, errorStack);
        }
      }),
    );
  }
}
