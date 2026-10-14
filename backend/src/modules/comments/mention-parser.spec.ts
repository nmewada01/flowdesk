import { BadRequestException } from '@nestjs/common';
import { extractMentionHandles } from './mention-parser';

describe('extractMentionHandles', () => {
  it('normalizes handles, strips trailing punctuation, and deduplicates', () => {
    expect(extractMentionHandles('Hi @Jamie_1, and @jamie_1!')).toEqual([
      'jamie_1',
    ]);
  });

  it('ignores email addresses', () => {
    expect(extractMentionHandles('mail me@domain.com')).toEqual([]);
  });

  it.each(['@ab', '@this_handle_is_way_too_long_to_be_valid', '@bad-name'])(
    'rejects invalid mention syntax: %s',
    (mention) => {
      expect(() => extractMentionHandles(`Hello ${mention}`)).toThrow(
        BadRequestException,
      );
    },
  );
});
