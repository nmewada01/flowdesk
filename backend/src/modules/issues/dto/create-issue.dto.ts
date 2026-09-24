import { ICreateIssueRequest } from '@flowdesk/shared';
import type { IssuePriority } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateIssueDto implements ICreateIssueRequest {
  @ApiProperty({ example: 'Fix login redirect bug' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  declare title: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  declare description?: string;

  @ApiProperty({ required: false, enum: ['low', 'medium', 'high', 'urgent'] })
  @IsOptional()
  @IsIn(['low', 'medium', 'high', 'urgent'])
  declare priority?: IssuePriority;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  declare assigneeId?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  declare dueDate?: string;
}
