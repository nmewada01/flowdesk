import { ACTIVITY_TYPES, type ActivityType } from '@flowdesk/shared';
import { IsIn, IsOptional } from 'class-validator';

export class ActivityTypeQueryDto {
  @IsOptional()
  @IsIn(ACTIVITY_TYPES)
  type?: ActivityType;
}
