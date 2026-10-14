import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCommentDto } from './create-comment.dto';

describe('CreateCommentDto validation', () => {
  it('transforms a string parent ID into a positive integer', async () => {
    const dto = plainToInstance(CreateCommentDto, {
      body: 'A useful reply',
      parentCommentId: '12',
    });

    expect(dto.parentCommentId).toBe(12);
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each(['', '   ', 'x'.repeat(2001)])(
    'rejects invalid comment body: %s',
    async (body) => {
      const errors = await validate(
        plainToInstance(CreateCommentDto, { body }),
      );
      expect(errors.map((error) => error.property)).toContain('body');
    },
  );

  it('rejects non-positive parent comment IDs', async () => {
    const errors = await validate(
      plainToInstance(CreateCommentDto, {
        body: 'A reply',
        parentCommentId: '0',
      }),
    );

    expect(errors.map((error) => error.property)).toContain('parentCommentId');
  });
});
