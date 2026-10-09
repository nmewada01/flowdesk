import { ApiProperty } from '@nestjs/swagger';
import {
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import type { IssuePriority, IssueStatus } from '@flowdesk/shared';
import { ProjectModel } from '../../projects/models/project.model';
import { UserModel } from '../../users/models/user.model';

@Table({
  tableName: 'issues',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: true,
})
export class IssueModel extends Model<IssueModel> {
  @ApiProperty({ example: 1 })
  @Column({
    field: 'issue_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare issueId: number;

  @ForeignKey(() => ProjectModel)
  @Column({ field: 'project_id', type: DataType.INTEGER, allowNull: false })
  declare projectId: number;

  @BelongsTo(() => ProjectModel)
  declare project: ProjectModel;

  @ApiProperty({ example: 'FD-1' })
  @Column({ field: 'issue_key', type: DataType.STRING(20), allowNull: false })
  declare issueKey: string;

  @ApiProperty({ example: 'Fix login redirect bug' })
  @Column({ field: 'title', type: DataType.STRING(255), allowNull: false })
  declare title: string;

  @Column({ field: 'description', type: DataType.TEXT, allowNull: true })
  declare description: string | null;

  @ApiProperty({ example: 'todo' })
  @Column({
    field: 'status',
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'todo',
  })
  declare status: IssueStatus;

  @ApiProperty({ example: 'medium' })
  @Column({
    field: 'priority',
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'medium',
  })
  declare priority: IssuePriority;

  @ForeignKey(() => UserModel)
  @Column({ field: 'assignee_id', type: DataType.INTEGER, allowNull: true })
  declare assigneeId: number | null;

  @BelongsTo(() => UserModel, 'assigneeId')
  declare assignee: UserModel | null;

  @ForeignKey(() => UserModel)
  @Column({ field: 'reporter_id', type: DataType.INTEGER, allowNull: false })
  declare reporterId: number;

  @BelongsTo(() => UserModel, 'reporterId')
  declare reporter: UserModel;

  @Column({ field: 'due_date', type: DataType.DATE, allowNull: true })
  declare dueDate: Date | null;

  @Column({ field: 'completed_at', type: DataType.DATE, allowNull: true })
  declare completedAt: Date | null;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;

  @UpdatedAt
  @Column({
    field: 'updated_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare updatedAt: Date;
}
