jest.mock('./issues.service', () => ({
  IssuesService: class IssuesService {},
}));
jest.mock('../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));

import { BadRequestException } from '@nestjs/common';
import { IssuesService } from './issues.service';
import { MyIssuesController } from './my-issue.controller';

describe('MyIssuesController', () => {
  const issuesService = {
    findAssignedToUser: jest.fn(),
    getIssueStatsForUser: jest.fn(),
    findIssueTrendForUser: jest.fn(),
  };
  const user = { sub: 21, email: 'member@example.com', roles: [] };
  let controller: MyIssuesController;

  beforeEach(() => {
    jest.resetAllMocks();
    controller = new MyIssuesController(
      issuesService as unknown as IssuesService,
    );
  });

  it('delegates assigned issues and stats to the current user', async () => {
    const issues = [{ issueId: 4 }];
    issuesService.findAssignedToUser.mockResolvedValue(issues);
    issuesService.getIssueStatsForUser.mockResolvedValue({ total: 1 });

    await expect(controller.findAssignedToUser(user)).resolves.toBe(issues);
    await expect(controller.getMyIssueStats(user)).resolves.toEqual({
      total: 1,
    });
    expect(issuesService.findAssignedToUser).toHaveBeenCalledWith(21);
    expect(issuesService.getIssueStatsForUser).toHaveBeenCalledWith(21);
  });

  it('uses UTC by default and rejects an invalid timezone before querying', () => {
    void controller.findMyIssueTrend(user);
    expect(issuesService.findIssueTrendForUser).toHaveBeenCalledWith(21, 'UTC');

    expect(() => controller.findMyIssueTrend(user, 'Not/A_Timezone')).toThrow(
      BadRequestException,
    );
    expect(issuesService.findIssueTrendForUser).toHaveBeenCalledTimes(1);
  });
});
