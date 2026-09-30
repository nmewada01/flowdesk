import { BadRequestException } from '@nestjs/common';

export function extractMentionHandles(body: string): string[] {
  const handles: string[] = [];
  for (const match of body.matchAll(/(?<![\w.+-])@([^\s]+)/g)) {
    let candidate = match[1].toLowerCase();
    const trailingPunctuation = `.,!?;:)]}>'"`;
    while (
      candidate.length &&
      trailingPunctuation.includes(candidate.at(-1)!)
    ) {
      candidate = candidate.slice(0, -1);
    }
    const handle = candidate;
    if (!/^[a-z0-9_]{3,30}$/.test(handle)) {
      throw new BadRequestException(
        'Mention handles must be 3 to 30 letters, numbers, or underscores',
      );
    }
    handles.push(handle);
  }
  return [...new Set(handles)];
}
