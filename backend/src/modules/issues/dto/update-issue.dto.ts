import { IUpdateIssueRequest } from '@flowdesk/shared';
import type { IssueStatus, IssuePriority } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateIssueDto implements IUpdateIssueRequest {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  declare title?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  declare description?: string;

  @ApiProperty({ required: false, enum: ['todo', 'in-progress', 'qa', 'done'] })
  @IsOptional()
  @IsIn(['todo', 'in-progress', 'qa', 'done'])
  declare status?: IssueStatus;

  @ApiProperty({ required: false, enum: ['low', 'medium', 'high', 'urgent'] })
  @IsOptional()
  @IsIn(['low', 'medium', 'high', 'urgent'])
  declare priority?: IssuePriority;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  declare assigneeId?: number | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  declare dueDate?: string | null;
}
