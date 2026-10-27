import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IFeatureSetting, SettingCategory } from '@flowdesk/shared';
import { FeatureSettingModel } from './models/feature-setting.model';
import { UpdateFeatureSettingDto } from './dto/update-feature-setting.dto';

const VALID_CATEGORIES: SettingCategory[] = [
  'project',
  'issue',
  'assignment',
  'comment',
];

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(FeatureSettingModel)
    private readonly featureSettingModel: typeof FeatureSettingModel,
  ) {}

  async listAllSettings(): Promise<IFeatureSetting[]> {
    const rows = await this.featureSettingModel.findAll({
      order: [['category', 'ASC']],
    });
    return rows.map((row) => this.toFeatureSetting(row));
  }

  async updateSettingForCategory(
    category: SettingCategory,
    dto: UpdateFeatureSettingDto,
    actorId: number,
  ): Promise<IFeatureSetting> {
    this.assertValidCategory(category);
    const row = await this.featureSettingModel.findOne({ where: { category } });
    if (!row)
      throw new NotFoundException(
        `No settings row exists for category "${category}"`,
      );

    if (dto.emailEnabled !== undefined) row.emailEnabled = dto.emailEnabled;
    if (dto.activityEnabled !== undefined)
      row.activityEnabled = dto.activityEnabled;
    if (dto.aiEnabled !== undefined) row.aiEnabled = dto.aiEnabled;
    row.updatedBy = actorId;
    row.updatedAt = new Date();
    await row.save();

    return this.toFeatureSetting(row);
  }

  // One small read per call — fine at this scale since it's only checked
  // when logging activity or queuing an email, not on every request. A
  // Redis cache in front of this would be the obvious next step if that
  // call frequency ever grows.
  async isActivityLoggingEnabled(category: SettingCategory): Promise<boolean> {
    const row = await this.featureSettingModel.findOne({
      where: { category },
      attributes: ['activityEnabled'],
    });
    return row?.activityEnabled ?? true;
  }

  async isEmailNotificationEnabled(
    category: SettingCategory,
  ): Promise<boolean> {
    const row = await this.featureSettingModel.findOne({
      where: { category },
      attributes: ['emailEnabled'],
    });
    return row?.emailEnabled ?? true;
  }

  async isAiEnabledForCategory(category: SettingCategory): Promise<boolean> {
    const row = await this.featureSettingModel.findOne({
      where: { category },
      attributes: ['aiEnabled'],
    });
    return row?.aiEnabled ?? true;
  }

  private assertValidCategory(
    category: string,
  ): asserts category is SettingCategory {
    if (!VALID_CATEGORIES.includes(category as SettingCategory)) {
      throw new NotFoundException(`Unknown settings category "${category}"`);
    }
  }

  private toFeatureSetting(row: FeatureSettingModel): IFeatureSetting {
    return {
      category: row.category,
      emailEnabled: row.emailEnabled,
      activityEnabled: row.activityEnabled,
      aiEnabled: row.aiEnabled ?? true,
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
