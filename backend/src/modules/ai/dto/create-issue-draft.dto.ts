import { IIssueDraftRequest } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateIssueDraftDto implements IIssueDraftRequest {
  @ApiProperty({
    example: 'Login page loops people back to dashboard after sign out',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  @Matches(/[\S\s]/, { message: 'roughText must contain text' })
  declare roughText: string;
}
