import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateIssueDto } from './create-issue.dto';
import { UpdateIssueDto } from './update-issue.dto';

describe('issue DTO validation', () => {
  it('accepts valid creation fields and rejects unsupported priority or date', async () => {
    await expect(
      validate(
        plainToInstance(CreateIssueDto, {
          title: 'Fix redirect',
          priority: 'high',
          dueDate: '2026-11-01T00:00:00.000Z',
        }),
      ),
    ).resolves.toHaveLength(0);

    const errors = await validate(
      plainToInstance(CreateIssueDto, {
        title: 'Fix redirect',
        priority: 'critical',
        dueDate: 'not-a-date',
      }),
    );
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['priority', 'dueDate']),
    );
  });

  it('rejects an unsupported transition status and non-integer assignee ID', async () => {
    const errors = await validate(
      plainToInstance(UpdateIssueDto, {
        status: 'blocked',
        assigneeId: 1.5,
      }),
    );

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['status', 'assigneeId']),
    );
  });
});
