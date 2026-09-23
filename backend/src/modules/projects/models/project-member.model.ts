import {
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { UserModel } from '../../users/models/user.model';
import { ProjectModel } from './project.model';

@Table({
  tableName: 'project_members',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class ProjectMember extends Model<ProjectMember> {
  @ForeignKey(() => ProjectModel)
  @Column({ field: 'project_id', type: DataType.INTEGER, primaryKey: true })
  declare projectId: number;

  @ForeignKey(() => UserModel)
  @Column({ field: 'user_id', type: DataType.INTEGER, primaryKey: true })
  declare userId: number;

  @CreatedAt
  @Column({
    field: 'added_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare addedAt: Date;
}
