import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreatedAt,
  DataType,
  Model,
  Table,
} from 'sequelize-typescript';

@Table({
  tableName: 'permissions',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class Permission extends Model<Permission> {
  @ApiProperty({ example: 1 })
  @Column({
    field: 'permission_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare permissionId: number;

  @ApiProperty({ example: 'projects:create' })
  @Column({ field: 'name', type: DataType.STRING(100), allowNull: false })
  declare name: string;

  @ApiProperty({ required: false })
  @Column({ field: 'description', type: DataType.STRING(255), allowNull: true })
  declare description: string | null;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;
}
