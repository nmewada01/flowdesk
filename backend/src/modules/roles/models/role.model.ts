import { ApiProperty } from '@nestjs/swagger';
import {
  BelongsToMany,
  Column,
  CreatedAt,
  DataType,
  Model,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { Permission } from './permission.model';
import { RolePermission } from './role-permission.model';
import { UserRole } from './user-role.model';
import { UserModel } from '../../users/models/user.model';

@Table({
  tableName: 'roles',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: true,
})
export class Role extends Model<Role> {
  @ApiProperty({ example: 1 })
  @Column({
    field: 'role_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare roleId: number;

  @ApiProperty({ example: 'admin' })
  @Column({ field: 'name', type: DataType.STRING(50), allowNull: false })
  declare name: string;

  @ApiProperty({ example: 'Full access to everything', required: false })
  @Column({ field: 'description', type: DataType.STRING(255), allowNull: true })
  declare description: string | null;

  @BelongsToMany(() => Permission, () => RolePermission)
  declare permissions: Permission[];

  @BelongsToMany(() => UserModel, () => UserRole)
  declare users: UserModel[];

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
