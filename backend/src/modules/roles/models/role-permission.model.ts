import {
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { Role } from './role.model';
import { Permission } from './permission.model';

@Table({
  tableName: 'role_permissions',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class RolePermission extends Model<RolePermission> {
  @ForeignKey(() => Role)
  @Column({ field: 'role_id', type: DataType.INTEGER, primaryKey: true })
  declare roleId: number;

  @ForeignKey(() => Permission)
  @Column({ field: 'permission_id', type: DataType.INTEGER, primaryKey: true })
  declare permissionId: number;
}
