import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IIssueDraft, Permission } from '@flowdesk/shared';
import type { Request, Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/interface/identity.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { CreateIssueDraftDto } from './dto/create-issue-draft.dto';
import { AiService } from './ai.service';

@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectAiController {
  constructor(private readonly aiService: AiService) {}

  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ISSUES_MANAGE)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @Post(':projectId/ai/issue-drafts')
  async createIssueDraft(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: CreateIssueDraftDto,
    @CurrentUser() user: JwtPayload,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<IIssueDraft> {
    const controller = new AbortController();
    const abortIfDisconnected = () => {
      if (!response.writableEnded) {
        controller.abort();
      }
    };
    request.once('aborted', abortIfDisconnected);
    response.once('close', abortIfDisconnected);

    try {
      return await this.aiService.createIssueDraft(
        projectId,
        user.sub,
        dto.roughText,
        controller.signal,
      );
    } finally {
      request.removeListener('aborted', abortIfDisconnected);
      response.removeListener('close', abortIfDisconnected);
    }
  }
}
