import { IIssueDraft } from '@flowdesk/shared';
import type { IssuePriority } from '@flowdesk/shared';
import { IsEnum, IsString, Length, MaxLength } from 'class-validator';

export class IssueDraftOutputDto implements IIssueDraft {
  @IsString()
  @Length(1, 120)
  declare title: string;

  @IsString()
  @MaxLength(4000)
  declare description: string;

  @IsEnum(['low', 'medium', 'high', 'urgent'])
  declare priority: IssuePriority;

  @IsString()
  @MaxLength(200)
  declare priorityReason: string;
}
