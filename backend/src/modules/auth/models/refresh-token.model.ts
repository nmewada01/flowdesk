import {
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
} from 'sequelize';

import { UserModel } from '../../users/models/user.model';

@Table({
  tableName: 'refresh_tokens',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class RefreshToken extends Model<
  InferAttributes<RefreshToken>,
  InferCreationAttributes<RefreshToken>
> {
  @Column({
    field: 'refresh_token_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare refreshTokenId: CreationOptional<number>;

  @ForeignKey(() => UserModel)
  @Column({ field: 'user_id', type: DataType.INTEGER, allowNull: false })
  declare userId: number;

  @Column({ field: 'token_hash', type: DataType.STRING(255), allowNull: false })
  declare tokenHash: string;

  @Column({
    field: 'revoked',
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  declare revoked: CreationOptional<boolean>;

  @Column({ field: 'expires_at', type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare createdAt: CreationOptional<Date>;
}
