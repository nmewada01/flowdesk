import { AuthProvider, IUserProfile } from '@flowdesk/shared';
import { ApiProperty } from '@nestjs/swagger';

export class UserResponseDto implements IUserProfile {
  @ApiProperty({ example: 1 })
  declare userId: number;

  @ApiProperty({ example: 'jane@flowdesk.com' })
  declare email: string;

  @ApiProperty({ example: 'Jane Doe' })
  declare name: string;

  declare username: string;

  @ApiProperty({
    example: 'local',
    enum: AuthProvider,
  })
  declare provider: AuthProvider;

  @ApiProperty({ example: true })
  declare isActive: boolean;

  @ApiProperty({
    example: ['DEVELOPER'],
    type: [String],
  })
  declare roles: string[];

  @ApiProperty({
    type: [String],
  })
  declare permissions: string[];

  @ApiProperty({
    example: '2026-09-13T10:30:00.000Z',
  })
  declare createdAt: Date;

  @ApiProperty({
    example: '2026-09-13T10:30:00.000Z',
  })
  declare updatedAt: Date;
}
