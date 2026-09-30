import { ApiProperty } from '@nestjs/swagger';
import {
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  HasMany,
  Model,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { IssueModel } from './issues/model/issue.model';
import { UserModel } from './users/models/user.model';

@Table({
  tableName: 'comments',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: true,
})
export class CommentModel extends Model<CommentModel> {
  @ApiProperty({ example: 1 })
  @Column({
    field: 'comment_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare commentId: number;

  @ForeignKey(() => IssueModel)
  @Column({ field: 'issue_id', type: DataType.INTEGER, allowNull: false })
  declare issueId: number;

  @ForeignKey(() => CommentModel)
  @Column({
    field: 'parent_comment_id',
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare parentCommentId: number | null;

  @BelongsTo(() => CommentModel, 'parentCommentId')
  declare parentComment: CommentModel | null;

  @HasMany(() => CommentModel, 'parentCommentId')
  declare replies: CommentModel[];

  @ForeignKey(() => UserModel)
  @Column({ field: 'author_id', type: DataType.INTEGER, allowNull: false })
  declare authorId: number;

  @BelongsTo(() => UserModel)
  declare author: UserModel;

  @ApiProperty({ example: 'Looks good, shipping this.' })
  @Column({ field: 'body', type: DataType.TEXT, allowNull: false })
  declare body: string;

  @ApiProperty()
  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;

  @ApiProperty()
  @UpdatedAt
  @Column({
    field: 'updated_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare updatedAt: Date;
}
