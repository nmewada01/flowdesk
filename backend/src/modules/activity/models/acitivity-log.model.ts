import type { ActivityType } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import {
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { ProjectModel } from '../../projects/models/project.model';
import { UserModel } from '../../users/models/user.model';

@Table({
  tableName: 'activity_log',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class ActivityLogModel extends Model<ActivityLogModel> {
  @ApiProperty({ example: 1 })
  @Column({
    field: 'activity_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare activityId: number;

  @ForeignKey(() => ProjectModel)
  @Column({ field: 'project_id', type: DataType.INTEGER, allowNull: false })
  declare projectId: number;

  @BelongsTo(() => ProjectModel)
  declare project: ProjectModel;

  @ForeignKey(() => UserModel)
  @Column({ field: 'actor_id', type: DataType.INTEGER, allowNull: false })
  declare actorId: number;

  @BelongsTo(() => UserModel)
  declare actor: UserModel;

  @Column({
    field: 'activity_type',
    type: DataType.STRING(30),
    allowNull: false,
  })
  declare activityType: ActivityType;

  @Column({ field: 'message', type: DataType.STRING(255), allowNull: false })
  declare message: string;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;
}
