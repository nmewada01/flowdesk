import { BadRequestException } from '@nestjs/common';
import { ActivityLogModel } from './models/activity-log.model';
import { SettingsService } from '../settings/settings.service';

jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined,
}));

import { ActivityLogService } from './activity-log.service';

describe('ActivityLogService', () => {
  const activityLogModel = {
    create: jest.fn(),
    findAll: jest.fn(),
  };
  const settingsService = { isActivityLoggingEnabled: jest.fn() };
  const service = new ActivityLogService(
    activityLogModel as unknown as typeof ActivityLogModel,
    settingsService as unknown as SettingsService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    activityLogModel.create.mockResolvedValue(undefined);
    activityLogModel.findAll.mockResolvedValue([]);
    settingsService.isActivityLoggingEnabled.mockResolvedValue(true);
  });

  it('does not create a record when activity logging is disabled', async () => {
    settingsService.isActivityLoggingEnabled.mockResolvedValue(false);

    await service.recordProjectActivity(
      4,
      2,
      'issue_created',
      'created an issue',
      'issue',
    );

    expect(activityLogModel.create).not.toHaveBeenCalled();
  });

  it('creates a record when activity logging is enabled', async () => {
    await service.recordProjectActivity(
      4,
      2,
      'issue_created',
      'created an issue',
      'issue',
    );

    expect(activityLogModel.create).toHaveBeenCalledWith({
      projectId: 4,
      actorId: 2,
      activityType: 'issue_created',
      message: 'created an issue',
    });
  });

  it('does not fail the operation when checking activity settings fails', async () => {
    settingsService.isActivityLoggingEnabled.mockRejectedValue(
      new Error('Settings unavailable'),
    );

    await expect(
      service.recordProjectActivity(
        4,
        2,
        'issue_created',
        'created an issue',
        'issue',
      ),
    ).resolves.toBeUndefined();
    expect(activityLogModel.create).not.toHaveBeenCalled();
  });

  it('does not fail the operation when activity persistence fails', async () => {
    activityLogModel.create.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(
      service.recordProjectActivity(
        4,
        2,
        'issue_created',
        'created an issue',
        'issue',
      ),
    ).resolves.toBeUndefined();
  });

  it('returns a bounded page in stable newest-first order with a cursor', async () => {
    const rows = Array.from({ length: 16 }, (_, index) => {
      const activityId = 100 - index;
      return {
        activityId,
        activityType: 'issue_created',
        actor: { name: 'Ada' },
        message: 'created an issue',
        project: { name: 'FlowDesk Core', key: 'FD' },
        createdAt: new Date(Date.UTC(2026, 9, 7, 12, 0, 0) - index * 1000),
      };
    });
    activityLogModel.findAll.mockResolvedValue(rows);

    const page = await service.findRecentActivityForUser(2, { limit: 15 });

    expect(page.items).toHaveLength(15);
    expect(page.items[0].activityId).toBe(100);
    expect(page.items[0]).toMatchObject({
      actorName: 'Ada',
      message: 'created an issue',
      projectName: 'FlowDesk Core',
      projectKey: 'FD',
    });
    expect(page.nextCursor).not.toBeNull();
    expect(
      JSON.parse(Buffer.from(page.nextCursor!, 'base64url').toString()),
    ).toEqual({
      createdAt: rows[14].createdAt.toISOString(),
      activityId: rows[14].activityId,
    });
    expect(activityLogModel.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        limit: 16,
        order: [
          ['createdAt', 'DESC'],
          ['activityId', 'DESC'],
        ],
      }),
    );
  });

  it('returns an empty page when no activity exists', async () => {
    await expect(
      service.findRecentActivityForUser(2, { limit: 15 }),
    ).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
  });

  it('rejects malformed cursors before querying', async () => {
    await expect(
      service.findRecentActivityForUser(2, {
        limit: 15,
        cursor: 'not a cursor',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(activityLogModel.findAll).not.toHaveBeenCalled();
  });
});
