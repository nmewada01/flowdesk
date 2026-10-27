import { Column, DataType, Model, Table } from 'sequelize-typescript';

@Table({
  tableName: 'ai_usage_log',
  schema: 'flowdesk',
  freezeTableName: true,
  timestamps: false,
})
export class AiUsageLogModel extends Model<AiUsageLogModel> {
  @Column({
    field: 'ai_usage_log_id',
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare aiUsageLogId: number;

  @Column({ field: 'user_id', type: DataType.INTEGER, allowNull: false })
  declare userId: number;

  @Column({ field: 'feature', type: DataType.STRING(40), allowNull: false })
  declare feature: string;

  @Column({
    field: 'status',
    type: DataType.STRING(20),
    allowNull: false,
  })
  declare status: 'success' | 'provider_error' | 'invalid_output' | 'timeout';

  @Column({ field: 'input_tokens', type: DataType.INTEGER, allowNull: true })
  declare inputTokens: number | null;

  @Column({ field: 'output_tokens', type: DataType.INTEGER, allowNull: true })
  declare outputTokens: number | null;

  @Column({ field: 'latency_ms', type: DataType.INTEGER, allowNull: true })
  declare latencyMs: number | null;

  @Column({
    field: 'created_at',
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare createdAt: Date;
}
