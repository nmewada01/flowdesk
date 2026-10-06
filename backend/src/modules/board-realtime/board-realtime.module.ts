import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { BoardGateway } from './board.gateway';
import { BoardRealtimeEvents } from './board-realtime-events.service';

@Module({
  imports: [AuthModule, ProjectsModule],
  providers: [BoardGateway, BoardRealtimeEvents],
  exports: [BoardRealtimeEvents],
})
export class BoardRealtimeModule {}
