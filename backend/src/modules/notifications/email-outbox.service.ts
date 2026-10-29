import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { EmailOutboxModel } from './models/email-outbox.model';
import {
  EmailDeliveryError,
  EmailNotificationService,
} from './email-notification.service';
import { ClaimedEmail } from './interface/email-outbox.interface';
import { SettingsService } from '../settings/settings.service';
import { EmailPayload } from './interface/email-notification.types';
import { SettingCategory } from '@flowdesk/shared';

const MAX_ATTEMPTS = 10;
const POLL_INTERVAL_MS = 5000;

@Injectable()
export class EmailOutboxService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailOutboxService.name);
  private timer: NodeJS.Timeout | undefined;
  private isDispatching = false;

  constructor(
    @InjectModel(EmailOutboxModel)
    private readonly outboxModel: typeof EmailOutboxModel,
    @InjectConnection() private readonly sequelize: Sequelize,
    private readonly emailService: EmailNotificationService,
    private readonly settingsService: SettingsService,
  ) {}

  onModuleInit(): void {
    if (!this.emailService.isConfigured()) {
      this.logger.warn(
        'Email delivery is disabled; configure SENDLIBERTY_API_KEY and EMAIL_FROM to send queued mail',
      );
      return;
    }
    this.timer = setInterval(() => void this.dispatchBatch(), POLL_INTERVAL_MS);
    this.timer.unref();
    void this.dispatchBatch();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async dispatchBatch(): Promise<void> {
    if (this.isDispatching || !this.emailService.isConfigured()) return;
    this.isDispatching = true;
    try {
      // One atomic FOR UPDATE SKIP LOCKED claim prevents multiple backend instances from sending the same email.
      const [claimed] = (await this.sequelize.query(
        `WITH pending AS (
          SELECT email_outbox_id
          FROM flowdesk.email_outbox
          WHERE sent_at IS NULL
            AND attempts < :maxAttempts
            AND available_at <= NOW()
            AND (locked_at IS NULL OR locked_at < NOW() - INTERVAL '5 minutes')
          ORDER BY available_at, email_outbox_id
          FOR UPDATE SKIP LOCKED
          LIMIT 5
        )
        UPDATE flowdesk.email_outbox AS outbox
        SET locked_at = NOW()
        FROM pending
        WHERE outbox.email_outbox_id = pending.email_outbox_id
        RETURNING outbox.email_outbox_id, outbox.recipient_email, outbox.payload, outbox.attempts`,
        { replacements: { maxAttempts: MAX_ATTEMPTS } },
      )) as [ClaimedEmail[], unknown];

      for (const email of claimed) await this.deliver(email);
    } catch (error) {
      this.logger.error(
        'Could not process email outbox batch',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.isDispatching = false;
    }
  }

  private async deliver(email: ClaimedEmail): Promise<void> {
    try {
      const category = this.emailCategory(email.payload);
      if (
        category &&
        !(await this.settingsService.isEmailNotificationEnabled(category))
      ) {
        await this.outboxModel.update(
          {
            attempts: MAX_ATTEMPTS,
            lockedAt: null,
            lastError: `Email notifications are disabled for the ${category} category`,
          },
          { where: { emailOutboxId: email.email_outbox_id } },
        );
        this.logger.log(
          `Email outbox ${email.email_outbox_id} skipped because ${category} email notifications are disabled`,
        );
        return;
      }

      await this.emailService.send(
        email.recipient_email,
        email.payload,
        `<flowdesk-outbox-${email.email_outbox_id}@flowdesk>`,
      );
      await this.outboxModel.update(
        { sentAt: new Date(), lockedAt: null, lastError: null },
        { where: { emailOutboxId: email.email_outbox_id } },
      );
    } catch (error) {
      this.emailService.logDeliveryFailure(email.email_outbox_id, error);
      const retryable =
        !(error instanceof EmailDeliveryError) || error.retryable;
      const attempts = retryable ? email.attempts + 1 : MAX_ATTEMPTS;
      const delayMs =
        error instanceof EmailDeliveryError && error.retryAfterMs !== undefined
          ? error.retryAfterMs
          : Math.min(60 * 60 * 1000, 1000 * 2 ** attempts);
      await this.outboxModel.update(
        {
          attempts,
          availableAt: new Date(Date.now() + delayMs),
          lockedAt: null,
          lastError:
            error instanceof Error
              ? error.message.slice(0, 2000)
              : String(error),
        },
        { where: { emailOutboxId: email.email_outbox_id } },
      );
    }
  }

  private emailCategory(payload: EmailPayload): SettingCategory | null {
    if (!('kind' in payload)) return 'comment';
    if (payload.emailCategory) return payload.emailCategory;
    switch (payload.action) {
      case 'added':
      case 'removed':
        return 'project';
      case 'assigned':
      case 'updated':
        return 'assignment';
      case 'mentioned':
        return 'issue';
    }
  }
}
