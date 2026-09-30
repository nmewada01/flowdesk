import {
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { CommentModel } from '../../comment.model';
import { UserModel } from '../../users/models/user.model';

@Table({
  tableName: 'comment_mentions',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class CommentMentionModel extends Model<CommentMentionModel> {
  @ForeignKey(() => CommentModel)
  @Column({ field: 'comment_id', type: DataType.INTEGER, primaryKey: true })
  declare commentId: number;

  @ForeignKey(() => UserModel)
  @Column({
    field: 'mentioned_user_id',
    type: DataType.INTEGER,
    primaryKey: true,
  })
  declare mentionedUserId: number;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;
}
