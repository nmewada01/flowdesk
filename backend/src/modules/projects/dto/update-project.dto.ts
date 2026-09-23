import { IUpdateProjectRequest } from '@flowdesk/shared';
import type { ProjectStatus } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProjectDto implements IUpdateProjectRequest {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  declare name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  declare description?: string;

  @ApiProperty({ required: false, enum: ['active', 'on-hold', 'completed'] })
  @IsOptional()
  @IsIn(['active', 'on-hold', 'completed'])
  declare status?: ProjectStatus;
}
