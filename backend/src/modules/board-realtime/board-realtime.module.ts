import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { BoardGateway } from './board.gateway';

@Module({
  imports: [AuthModule, ProjectsModule],
  providers: [BoardGateway],
})
export class BoardRealtimeModule {}
