import {
  IGoogleLoginRequest,
  ILoginRequest,
  IRegisterRequest,
} from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'jane@flowdesk.com' })
  @IsEmail()
  declare email: string;
}

export class ResetPasswordDto {
  @ApiProperty({ example: 'a-one-time-reset-token' })
  @IsString()
  @IsNotEmpty()
  declare token: string;

  @ApiProperty({ example: 'aNewStrongPassword123' })
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  declare password: string;
}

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

  @ApiProperty({ example: 'jane_doe' })
  @IsString()
  @Matches(/^[a-z0-9_]{3,30}$/i)
  declare username: string;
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
