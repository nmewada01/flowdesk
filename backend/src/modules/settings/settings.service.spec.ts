jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined,
}));

import { NotFoundException } from '@nestjs/common';
import { FeatureSettingModel } from './models/feature-setting.model';
import { SettingsService } from './settings.service';
import { UpdateFeatureSettingDto } from './dto/update-feature-setting.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

describe('SettingsService', () => {
  const featureSettingModel = { findAll: jest.fn(), findOne: jest.fn() };
  let service: SettingsService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new SettingsService(
      featureSettingModel as unknown as typeof FeatureSettingModel,
    );
  });

  it('returns enabled defaults when a category row is missing', async () => {
    featureSettingModel.findOne.mockResolvedValue(null);

    await expect(service.isActivityLoggingEnabled('issue')).resolves.toBe(true);
    await expect(service.isEmailNotificationEnabled('comment')).resolves.toBe(
      true,
    );
    await expect(service.isAiEnabledForCategory('issue')).resolves.toBe(true);
  });

  it('returns the persisted setting state', async () => {
    featureSettingModel.findOne
      .mockResolvedValueOnce({ activityEnabled: false })
      .mockResolvedValueOnce({ emailEnabled: false })
      .mockResolvedValueOnce({ aiEnabled: false });

    await expect(service.isActivityLoggingEnabled('project')).resolves.toBe(
      false,
    );
    await expect(service.isEmailNotificationEnabled('project')).resolves.toBe(
      false,
    );
    await expect(service.isAiEnabledForCategory('project')).resolves.toBe(
      false,
    );
  });

  it('rejects an unknown category before querying storage', async () => {
    await expect(
      service.updateSettingForCategory('unknown', {}, 7),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(featureSettingModel.findOne).not.toHaveBeenCalled();
  });

  it('updates only supplied flags and records the actor', async () => {
    const row = {
      category: 'issue',
      emailEnabled: true,
      activityEnabled: true,
      aiEnabled: true,
      updatedAt: new Date('2025-01-01T00:00:00.000Z'),
      save: jest.fn().mockResolvedValue(undefined),
    };
    featureSettingModel.findOne.mockResolvedValue(row);

    const result = await service.updateSettingForCategory(
      'issue',
      { emailEnabled: false, aiEnabled: false },
      42,
    );

    expect(row.emailEnabled).toBe(false);
    expect(row.activityEnabled).toBe(true);
    expect(row.aiEnabled).toBe(false);
    expect(row.updatedBy).toBe(42);
    expect(row.save).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      category: 'issue',
      emailEnabled: false,
      activityEnabled: true,
      aiEnabled: false,
    });
  });
});

describe('UpdateFeatureSettingDto validation', () => {
  it('accepts boolean toggles and rejects non-boolean values', async () => {
    await expect(
      validate(
        plainToInstance(UpdateFeatureSettingDto, {
          emailEnabled: false,
          activityEnabled: true,
          aiEnabled: true,
        }),
      ),
    ).resolves.toHaveLength(0);
    const errors = await validate(
      plainToInstance(UpdateFeatureSettingDto, { emailEnabled: 'false' }),
    );
    expect(errors.map((error) => error.property)).toContain('emailEnabled');
  });
});
