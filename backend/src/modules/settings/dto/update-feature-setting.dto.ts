import { IUpdateFeatureSettingRequest } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateFeatureSettingDto implements IUpdateFeatureSettingRequest {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  declare emailEnabled?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  declare activityEnabled?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  declare aiEnabled?: boolean;
}
