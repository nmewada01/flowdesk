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
import { AuthProvider } from '@flowdesk/shared';
import { Role } from '../../roles/models/role.model';
import { UserRole } from '../../roles/models/user-role.model';

@Table({
  tableName: 'users',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: true,
})
export class UserModel extends Model<UserModel> {
  @ApiProperty({ example: 1 })
  @Column({
    field: 'user_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare userId: number;

  @ApiProperty({ example: 'jane@flowdesk.com' })
  @Column({ field: 'email', type: DataType.STRING(255), allowNull: false })
  declare email: string;

  // Never exposed via @ApiProperty — this must never appear in a response.
  @Column({
    field: 'password_hash',
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare passwordHash: string | null;

  @ApiProperty({ example: 'Jane Doe' })
  @Column({ field: 'name', type: DataType.STRING(150), allowNull: false })
  declare name: string;

  @ApiProperty({ example: 'jane_doe' })
  @Column({ field: 'username', type: DataType.STRING(30), allowNull: false })
  declare username: string;

  @ApiProperty({ example: 'local', enum: AuthProvider })
  @Column({
    field: 'provider',
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: AuthProvider.LOCAL,
  })
  declare provider: AuthProvider;

  @Column({ field: 'google_id', type: DataType.STRING(255), allowNull: true })
  declare googleId: string | null;

  @ApiProperty({ example: true })
  @Column({
    field: 'is_active',
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  })
  declare isActive: boolean;

  @BelongsToMany(() => Role, () => UserRole)
  declare roles: Role[];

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
