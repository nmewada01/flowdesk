jest.mock('../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('./activity-log.service', () => ({
  ActivityLogService: class ActivityLogService {},
}));

import { MyActivityController } from './my-activity-log.controller';
import { ActivityLogService } from './activity-log.service';

describe('MyActivityController', () => {
  it('passes cursor, filters, and parsed limit into the user activity query', () => {
    const activityLogService = { findRecentActivityForUser: jest.fn() };
    const controller = new MyActivityController(
      activityLogService as unknown as ActivityLogService,
    );

    void controller.findMine(
      { sub: 5 } as never,
      { type: 'comment_added' } as never,
      'cursor-1',
      20,
      'release',
      '8',
    );

    expect(activityLogService.findRecentActivityForUser).toHaveBeenCalledWith(
      5,
      {
        cursor: 'cursor-1',
        limit: 20,
        query: 'release',
        type: 'comment_added',
        projectId: '8',
      },
    );
  });
});
