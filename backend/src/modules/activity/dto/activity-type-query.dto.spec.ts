import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ActivityTypeQueryDto } from './activity-type-query.dto';

describe('ActivityTypeQueryDto validation', () => {
  it('accepts a registered activity type and rejects unknown types', async () => {
    await expect(
      validate(
        plainToInstance(ActivityTypeQueryDto, { type: 'comment_added' }),
      ),
    ).resolves.toHaveLength(0);
    const errors = await validate(
      plainToInstance(ActivityTypeQueryDto, { type: 'made_up_event' }),
    );
    expect(errors.map((error) => error.property)).toContain('type');
  });
});
