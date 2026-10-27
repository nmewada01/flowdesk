import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { AiUsageLogModel } from './models/ai-usage-log.model';

@Injectable()
export class AiUsageService {
  constructor(
    @InjectModel(AiUsageLogModel)
    private readonly aiUsageLogModel: typeof AiUsageLogModel,
  ) {}

  async recordUsage(args: {
    userId: number;
    feature: string;
    status: 'success' | 'provider_error' | 'invalid_output' | 'timeout';
    inputTokens?: number | null;
    outputTokens?: number | null;
    latencyMs?: number | null;
  }): Promise<void> {
    await this.aiUsageLogModel.create({
      userId: args.userId,
      feature: args.feature,
      status: args.status,
      inputTokens: args.inputTokens ?? null,
      outputTokens: args.outputTokens ?? null,
      latencyMs: args.latencyMs ?? null,
    } as AiUsageLogModel);
  }

  async countUsageInLastDay(userId: number, feature: string): Promise<number> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return this.aiUsageLogModel.count({
      where: {
        userId,
        feature,
        createdAt: { [Op.gte]: twentyFourHoursAgo },
      },
    });
  }
}
