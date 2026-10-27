import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProjectsModule } from '../projects/projects.module';
import { SettingsModule } from '../settings/settings.module';
import { ProjectModel } from '../projects/models/project.model';
import { AI_LLM_CLIENT, LlmClient } from './llm/llm-client';
import { GeminiLlmClient } from './llm/gemini-llm.client';
import { AiService } from './ai.service';
import { AiUsageService } from './ai-usage.service';
import { AiUsageLogModel } from './models/ai-usage-log.model';
import { AiController } from './ai.controller';
import { ProjectAiController } from './project-ai.controller';
import { RolesModule } from '../roles/roles.module';

@Module({
  imports: [
    SequelizeModule.forFeature([AiUsageLogModel, ProjectModel]),
    SettingsModule,
    ProjectsModule,
    RolesModule,
  ],
  controllers: [AiController, ProjectAiController],
  providers: [
    AiService,
    AiUsageService,
    {
      provide: AI_LLM_CLIENT,
      useClass: GeminiLlmClient,
    },
    {
      provide: LlmClient,
      useExisting: AI_LLM_CLIENT,
    },
  ],
  exports: [AiService],
})
export class AiModule {}
