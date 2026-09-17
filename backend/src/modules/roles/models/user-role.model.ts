import {
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { Role } from './role.model';
import { UserModel } from '../../users/models/user.model';

@Table({
  tableName: 'user_roles',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class UserRole extends Model<UserRole> {
  @ForeignKey(() => UserModel)
  @Column({ field: 'user_id', type: DataType.INTEGER, primaryKey: true })
  declare userId: number;

  @ForeignKey(() => Role)
  @Column({ field: 'role_id', type: DataType.INTEGER, primaryKey: true })
  declare roleId: number;
}
