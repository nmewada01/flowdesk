import { ApiProperty } from '@nestjs/swagger';
import {
  BelongsToMany,
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import type { ProjectStatus } from '@flowdesk/shared';
import { UserModel } from '../../users/models/user.model';
import { ProjectMember } from './project-member.model';

@Table({
  tableName: 'projects',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: true,
})
export class ProjectModel extends Model<ProjectModel> {
  @ApiProperty({ example: 1 })
  @Column({
    field: 'project_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare projectId: number;

  @ApiProperty({ example: 'FlowDesk Core' })
  @Column({ field: 'name', type: DataType.STRING(150), allowNull: false })
  declare name: string;

  @ApiProperty({ example: 'FD' })
  @Column({ field: 'key', type: DataType.STRING(10), allowNull: false })
  declare key: string;

  @ApiProperty({ required: false })
  @Column({ field: 'description', type: DataType.STRING(500), allowNull: true })
  declare description: string | null;

  @ApiProperty({ example: 'active', enum: ['active', 'on-hold', 'completed'] })
  @Column({
    field: 'status',
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'active',
  })
  declare status: ProjectStatus;

  @Column({
    field: 'issue_counter',
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  declare issueCounter: number;

  @ForeignKey(() => UserModel)
  @Column({ field: 'created_by', type: DataType.INTEGER, allowNull: false })
  declare createdBy: number;

  @BelongsToMany(() => UserModel, () => ProjectMember)
  declare members: UserModel[];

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
