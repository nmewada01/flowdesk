import {
  IGoogleLoginRequest,
  ILoginRequest,
  IRegisterRequest,
} from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto implements ILoginRequest {
  @ApiProperty({ example: 'jane@flowdesk.com' })
  @IsEmail()
  declare email: string;

  @ApiProperty({ example: 'aStrongPassword123' })
  @IsNotEmpty()
  declare password: string;
}

export class RegisterDto implements IRegisterRequest {
  @ApiProperty({ example: 'jane@flowdesk.com' })
  @IsEmail()
  declare email: string;

  @ApiProperty({ example: 'aStrongPassword123' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  declare password: string;

  @ApiProperty({ example: 'Jane Doe' })
  @IsNotEmpty()
  declare name: string;
}

export class GoogleLoginDto implements IGoogleLoginRequest {
  @ApiProperty({
    description:
      'The ID token returned by Google Identity Services on the frontend',
  })
  @IsString()
  @IsNotEmpty()
  declare idToken: string;
}
