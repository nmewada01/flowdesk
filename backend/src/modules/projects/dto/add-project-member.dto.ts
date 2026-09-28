import { IAddProjectMemberRequest } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class AddProjectMemberDto implements IAddProjectMemberRequest {
  @ApiProperty({ example: 'teammate@company.com' })
  @IsEmail()
  declare email: string;
}
