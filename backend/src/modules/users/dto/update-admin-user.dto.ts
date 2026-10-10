import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  Min,
} from 'class-validator';

export class UpdateAdminUserDto {
  @ApiProperty({ type: [Number], required: false })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  declare roleIds?: number[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  declare isActive?: boolean;
}
