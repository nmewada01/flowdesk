import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
} from 'sequelize';
import {
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { UserModel } from '../../users/models/user.model';

@Table({
  tableName: 'password_reset_tokens',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class PasswordResetToken extends Model<
  InferAttributes<PasswordResetToken>,
  InferCreationAttributes<PasswordResetToken>
> {
  @Column({
    field: 'password_reset_token_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare passwordResetTokenId: CreationOptional<number>;

  @ForeignKey(() => UserModel)
  @Column({ field: 'user_id', type: DataType.INTEGER, allowNull: false })
  declare userId: number;

  @Column({ field: 'token_hash', type: DataType.CHAR(64), allowNull: false })
  declare tokenHash: string;

  @Column({ field: 'expires_at', type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;

  @Column({
    field: 'used_at',
    type: DataType.DATE,
    allowNull: true,
    defaultValue: null,
  })
  declare usedAt: CreationOptional<Date | null>;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: CreationOptional<Date>;
}
