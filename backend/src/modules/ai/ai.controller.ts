import { IAiCapabilities } from '@flowdesk/shared';
import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiService } from './ai.service';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('capabilities')
  async getCapabilities(): Promise<IAiCapabilities> {
    return this.aiService.getCapabilities();
  }
}
