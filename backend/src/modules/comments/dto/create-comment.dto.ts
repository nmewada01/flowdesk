import { ICreateCommentRequest } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateCommentDto implements ICreateCommentRequest {
  @ApiProperty({ example: 'Looks good, shipping this.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  declare body: string;
}
