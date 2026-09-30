import {
  Column,
  BelongsTo,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { UserModel } from '../../users/models/user.model';
import { ProjectModel } from '../../projects/models/project.model';
import { IssueModel } from '../../issues/model/issue.model';
import { CommentModel } from '../../comment.model';

@Table({
  tableName: 'notifications',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class NotificationModel extends Model<NotificationModel> {
  @Column({
    field: 'notification_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare notificationId: number;

  @ForeignKey(() => UserModel)
  @Column({ field: 'recipient_id', type: DataType.INTEGER, allowNull: false })
  declare recipientId: number;

  @ForeignKey(() => UserModel)
  @Column({ field: 'actor_id', type: DataType.INTEGER, allowNull: true })
  declare actorId: number | null;

  @BelongsTo(() => UserModel, 'actorId')
  declare actor: UserModel | null;

  @Column({ field: 'type', type: DataType.STRING(30), allowNull: false })
  declare type: string;

  @Column({ field: 'message', type: DataType.STRING(255), allowNull: false })
  declare message: string;

  @ForeignKey(() => ProjectModel)
  @Column({ field: 'project_id', type: DataType.INTEGER, allowNull: true })
  declare projectId: number | null;

  @ForeignKey(() => IssueModel)
  @Column({ field: 'issue_id', type: DataType.INTEGER, allowNull: true })
  declare issueId: number | null;

  @ForeignKey(() => CommentModel)
  @Column({ field: 'comment_id', type: DataType.INTEGER, allowNull: true })
  declare commentId: number | null;

  @Column({
    field: 'is_read',
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  declare isRead: boolean;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;
}
