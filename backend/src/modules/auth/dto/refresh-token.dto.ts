import { IRefreshToken } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto implements IRefreshToken {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  declare refreshToken: string;
}
