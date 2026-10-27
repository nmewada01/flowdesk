import type { SettingCategory } from '@flowdesk/shared';
import { Column, DataType, Model, Table } from 'sequelize-typescript';

@Table({
  tableName: 'feature_settings',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class FeatureSettingModel extends Model<FeatureSettingModel> {
  @Column({
    field: 'feature_setting_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare featureSettingId: number;

  @Column({ field: 'category', type: DataType.STRING(30), allowNull: false })
  declare category: SettingCategory;

  @Column({
    field: 'email_enabled',
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  })
  declare emailEnabled: boolean;

  @Column({
    field: 'activity_enabled',
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  })
  declare activityEnabled: boolean;

  @Column({
    field: 'ai_enabled',
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  })
  declare aiEnabled: boolean;

  @Column({ field: 'updated_by', type: DataType.INTEGER, allowNull: true })
  declare updatedBy: number | null;

  @Column({
    field: 'updated_at',
    type: DataType.DATE,
    defaultValue: DataType.NOW,
  })
  declare updatedAt: Date;
}
