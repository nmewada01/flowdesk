import { IAddProjectMemberRequest } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class AddProjectMemberDto implements IAddProjectMemberRequest {
  @ApiProperty({ example: 42 })
  @IsInt()
  @Min(1)
  declare userId: number;
}
