import { ICreateProjectRequest } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateProjectDto implements ICreateProjectRequest {
  @ApiProperty({ example: 'FlowDesk Core' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  declare name: string;

  @ApiProperty({
    example: 'FD',
    description: '2-10 letters/numbers, no spaces',
  })
  @IsString()
  @Matches(/^[A-Za-z0-9]{2,10}$/, {
    message: 'Key must be 2-10 letters/numbers, no spaces',
  })
  declare key: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  declare description?: string;
}
