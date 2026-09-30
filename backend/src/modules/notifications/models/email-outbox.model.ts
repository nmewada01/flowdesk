import {
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { NotificationModel } from './notification.model';

@Table({
  tableName: 'email_outbox',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class EmailOutboxModel extends Model<EmailOutboxModel> {
  @Column({
    field: 'email_outbox_id',
    type: DataType.BIGINT,
    primaryKey: true,
    autoIncrement: true,
  })
  declare emailOutboxId: number;

  @ForeignKey(() => NotificationModel)
  @Column({
    field: 'notification_id',
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare notificationId: number;

  @Column({
    field: 'recipient_email',
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare recipientEmail: string;

  @Column({ field: 'payload', type: DataType.JSONB, allowNull: false })
  declare payload: Record<string, unknown>;

  @Column({ field: 'attempts', type: DataType.INTEGER, allowNull: false })
  declare attempts: number;

  @Column({ field: 'available_at', type: DataType.DATE, allowNull: false })
  declare availableAt: Date;

  @Column({ field: 'locked_at', type: DataType.DATE, allowNull: true })
  declare lockedAt: Date | null;

  @Column({ field: 'sent_at', type: DataType.DATE, allowNull: true })
  declare sentAt: Date | null;

  @Column({ field: 'last_error', type: DataType.TEXT, allowNull: true })
  declare lastError: string | null;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;
}
