import {
  BadGatewayException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AiConfig, IIssueDraft } from '@flowdesk/shared';
import { ProjectModel } from '../projects/models/project.model';
import { ProjectsService } from '../projects/projects.service';
import { SettingsService } from '../settings/settings.service';
import { AiUsageService } from './ai-usage.service';
import { createAiConfig, isAiConfigured } from './config/ai.config';
import { IssueDraftOutputDto } from './dto/issue-draft-output.dto';
import {
  AI_LLM_CLIENT,
  LlmClient,
  LlmCompletionResult,
  LlmProviderError,
  LlmTimeoutError,
} from './llm/llm-client';
import { buildIssueDraftPrompt } from './prompts/issue-draft.prompt';

type DraftOutcome =
  | 'success'
  | 'timeout'
  | 'provider_error'
  | 'invalid_output'
  | 'rejected'
  | 'cancelled';

interface DraftTimings {
  preCallChecksMs: number | null;
  adminSwitchMs: number | null;
  dailyUsageCountMs: number | null;
  membershipMs: number | null;
  promptBuildMs: number | null;
  providerCallMs: number | null;
  parseAndValidationMs: number | null;
  usageLoggingMs: number | null;
  totalMs: number | null;
}

interface MeasuredResult<T> {
  value: T;
  elapsedMs: number;
}

function measureAsync<T>(
  operation: () => Promise<T>,
  onComplete: (elapsedMs: number) => void,
): Promise<MeasuredResult<T>> {
  const startedAt = Date.now();
  return operation().then(
    (value) => {
      const elapsedMs = Date.now() - startedAt;
      onComplete(elapsedMs);
      return { value, elapsedMs };
    },
    (error: unknown) => {
      onComplete(Date.now() - startedAt);
      throw error;
    },
  );
}

function createEmptyTimings(): DraftTimings {
  return {
    preCallChecksMs: null,
    adminSwitchMs: null,
    dailyUsageCountMs: null,
    membershipMs: null,
    promptBuildMs: null,
    providerCallMs: null,
    parseAndValidationMs: null,
    usageLoggingMs: null,
    totalMs: null,
  };
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly aiConfig: AiConfig;

  constructor(
    @InjectModel(ProjectModel)
    private readonly projectModel: typeof ProjectModel,
    private readonly projectsService: ProjectsService,
    private readonly settingsService: SettingsService,
    private readonly aiUsageService: AiUsageService,
    @Inject(AI_LLM_CLIENT)
    private readonly llmClient: LlmClient,
    configService: ConfigService,
  ) {
    this.aiConfig = createAiConfig(configService);
  }

  async getCapabilities(): Promise<{ issueDrafting: boolean }> {
    const issueDrafting =
      isAiConfigured(this.aiConfig) &&
      (await this.settingsService.isAiEnabledForCategory('issue'));
    return { issueDrafting };
  }

  async createIssueDraft(
    projectId: number,
    userId: number,
    roughText: string,
    requestSignal?: AbortSignal,
  ): Promise<IIssueDraft> {
    const requestStartedAt = Date.now();
    const timings = createEmptyTimings();
    let outcome: DraftOutcome = 'success';
    let httpStatus: number = HttpStatus.OK;
    let providerHttpStatus: number | null = null;
    let retryAttempts = 0;
    let inputTokens: number | null = null;
    let outputTokens: number | null = null;
    let thinkingTokens: number | null = null;
    let providerStartedAt: number | null = null;

    const trimmedText = roughText.trim();
    if (!trimmedText) {
      throw new BadGatewayException(
        'The AI returned an unusable draft, please try again',
      );
    }

    const controller = new AbortController();
    let timedOut = false;
    let rejectAborted: ((reason?: Error) => void) | undefined;
    const callerAborted = new Promise<never>((_, reject) => {
      rejectAborted = reject;
    });
    const onCallerAbort = () => {
      controller.abort();
      rejectAborted?.(new LlmTimeoutError());
    };
    requestSignal?.addEventListener('abort', onCallerAbort, { once: true });
    if (requestSignal?.aborted) {
      onCallerAbort();
    }

    const timeoutMs =
      Number.isFinite(this.aiConfig.timeoutMs) &&
      this.aiConfig.timeoutMs > 0
        ? Math.min(this.aiConfig.timeoutMs, 10000)
        : 10000;
    let timeoutId!: ReturnType<typeof setTimeout>;
    const deadline = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new LlmTimeoutError());
      }, timeoutMs);
    });

    const operation = this.generateDraft(
      projectId,
      userId,
      trimmedText,
      controller.signal,
      timeoutMs,
      timings,
      (startedAt) => {
        providerStartedAt = startedAt;
      },
      (completion) => {
        inputTokens = completion.inputTokens ?? null;
        outputTokens = completion.outputTokens ?? null;
        thinkingTokens = completion.thinkingTokens ?? null;
        providerHttpStatus = completion.httpStatus;
        retryAttempts = completion.retryAttempts;
      },
    );

    try {
      const draft = await Promise.race([operation, deadline, callerAborted]);
      timings.totalMs = Date.now() - requestStartedAt;
      this.scheduleUsageLog(
        {
          userId,
          feature: 'issue_drafting',
          status: 'success',
          inputTokens,
          outputTokens,
          latencyMs: timings.totalMs,
        },
        timings,
        {
          outcome,
          httpStatus,
          providerHttpStatus,
          retryAttempts,
          inputTokens,
          outputTokens,
          thinkingTokens,
        },
      );
      return draft;
    } catch (error) {
      timings.totalMs = Date.now() - requestStartedAt;
      if (providerStartedAt !== null && timings.providerCallMs === null) {
        timings.providerCallMs = Date.now() - providerStartedAt;
      }

      if (requestSignal?.aborted) {
        outcome = 'cancelled';
        httpStatus = 499;
      } else if (
        timedOut ||
        error instanceof LlmTimeoutError ||
        (error instanceof Error && error.name === 'AbortError')
      ) {
        outcome = 'timeout';
        httpStatus = HttpStatus.SERVICE_UNAVAILABLE;
      } else if (error instanceof BadGatewayException) {
        outcome = 'invalid_output';
        httpStatus = HttpStatus.BAD_GATEWAY;
      } else if (error instanceof HttpException) {
        outcome = 'rejected';
        httpStatus = error.getStatus();
      } else {
        outcome = 'provider_error';
        httpStatus = HttpStatus.SERVICE_UNAVAILABLE;
      }

      if (error instanceof LlmProviderError) {
        providerHttpStatus = error.httpStatus;
        retryAttempts = error.retryAttempts;
      }

      if (providerStartedAt !== null) {
        const usageStatus =
          outcome === 'timeout'
            ? 'timeout'
            : outcome === 'invalid_output'
              ? 'invalid_output'
              : 'provider_error';
        this.scheduleUsageLog(
          {
            userId,
            feature: 'issue_drafting',
            status: usageStatus,
            inputTokens,
            outputTokens,
            latencyMs: timings.totalMs,
          },
          timings,
          {
            outcome,
            httpStatus,
            providerHttpStatus,
            retryAttempts,
            inputTokens,
            outputTokens,
            thinkingTokens,
          },
        );
      } else {
        this.logTiming({
          ...timings,
          outcome,
          httpStatus,
          providerHttpStatus,
          retryAttempts,
          inputTokens,
          outputTokens,
          thinkingTokens,
        });
      }

      if (outcome === 'cancelled') {
        throw error;
      }
      if (outcome === 'timeout') {
        throw new ServiceUnavailableException(
          `AI issue drafting timed out after ${Math.ceil(timeoutMs / 1000)} seconds. Please try again, or write the issue manually.`,
        );
      }
      if (error instanceof HttpException) {
        throw error;
      }
      if (outcome === 'invalid_output') {
        throw new BadGatewayException(
          'The AI returned an unusable draft, please try again',
        );
      }

      this.logger.warn(
        error instanceof LlmProviderError
          ? `AI provider request failed (providerStatus=${error.httpStatus} retries=${error.retryAttempts})`
          : `AI provider request failed (providerStatus=unavailable errorType=${error instanceof Error ? error.name : 'unknown'})`,
      );
      throw new ServiceUnavailableException(
        'AI is unavailable right now, please try again or write the issue manually',
      );
    } finally {
      clearTimeout(timeoutId);
      requestSignal?.removeEventListener('abort', onCallerAbort);
    }
  }

  private async generateDraft(
    projectId: number,
    userId: number,
    trimmedText: string,
    signal: AbortSignal,
    timeoutMs: number,
    timings: DraftTimings,
    onProviderStart: (startedAt: number) => void,
    onProviderComplete: (result: LlmCompletionResult) => void,
  ): Promise<IIssueDraft> {
    const checksStartedAt = Date.now();
    const adminCheck = measureAsync(
      () => this.settingsService.isAiEnabledForCategory('issue'),
      (elapsedMs) => {
        timings.adminSwitchMs = elapsedMs;
      },
    ).then((result) => result.value);
    const usageCountCheck = measureAsync(
      () => this.aiUsageService.countUsageInLastDay(userId, 'issue_drafting'),
      (elapsedMs) => {
        timings.dailyUsageCountMs = elapsedMs;
      },
    ).then((result) => result.value);
    const membershipCheck = measureAsync(
      () => this.projectsService.assertMembership(projectId, userId),
      (elapsedMs) => {
        timings.membershipMs = elapsedMs;
      },
    );

    let isFeatureEnabled: boolean;
    let usageCount: number;
    try {
      [isFeatureEnabled, usageCount] = await Promise.all([
        adminCheck,
        usageCountCheck,
        membershipCheck,
      ]);
    } finally {
      timings.preCallChecksMs = Date.now() - checksStartedAt;
    }

    if (!isAiConfigured(this.aiConfig) || !isFeatureEnabled) {
      throw new ServiceUnavailableException(
        'AI issue drafting is unavailable right now. Please try again later.',
      );
    }
    if (usageCount >= this.aiConfig.dailyLimitPerUser) {
      throw new HttpException(
        `AI issue drafting limit reached for today (${this.aiConfig.dailyLimitPerUser} requests).`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (signal.aborted) {
      throw new LlmTimeoutError();
    }

    const project = await this.projectModel.findByPk(projectId);
    if (signal.aborted) {
      throw new LlmTimeoutError();
    }
    if (!project) {
      throw new Error('Project not found');
    }

    const promptStartedAt = Date.now();
    const { systemPrompt, userMessage } = buildIssueDraftPrompt(
      trimmedText,
      project.name,
    );
    timings.promptBuildMs = Date.now() - promptStartedAt;
    if (signal.aborted) {
      throw new LlmTimeoutError();
    }

    const providerStartedAt = Date.now();
    onProviderStart(providerStartedAt);
    let completion: LlmCompletionResult;
    try {
      completion = await this.llmClient.complete(systemPrompt, userMessage, {
        maxTokens: this.aiConfig.maxOutputTokens,
        timeoutMs: Math.max(1, timeoutMs - (Date.now() - providerStartedAt)),
        signal,
      });
    } finally {
      if (timings.providerCallMs === null) {
        timings.providerCallMs = Date.now() - providerStartedAt;
      }
    }
    onProviderComplete(completion);

    const validationStartedAt = Date.now();
    const parsedDraft = await this.parseIssueDraftResponse(completion.text);
    timings.parseAndValidationMs = Date.now() - validationStartedAt;
    return parsedDraft;
  }

  private scheduleUsageLog(
    args: Parameters<AiUsageService['recordUsage']>[0],
    timings: DraftTimings,
    metadata: {
      outcome: DraftOutcome;
      httpStatus: number;
      providerHttpStatus: number | null;
      retryAttempts: number;
      inputTokens: number | null;
      outputTokens: number | null;
      thinkingTokens: number | null;
    },
  ): void {
    setImmediate(() => {
      const usageStartedAt = Date.now();
      void this.aiUsageService
        .recordUsage(args)
        .then(() => {
          timings.usageLoggingMs = Date.now() - usageStartedAt;
        })
        .catch(() => {
          timings.usageLoggingMs = Date.now() - usageStartedAt;
          this.logger.warn('AI usage log write failed (status=error)');
        })
        .finally(() => {
          this.logTiming({
            ...timings,
            ...metadata,
          });
        });
    });
  }

  private logTiming(
    details: DraftTimings & {
      outcome: DraftOutcome;
      httpStatus: number;
      providerHttpStatus: number | null;
      retryAttempts: number;
      inputTokens: number | null;
      outputTokens: number | null;
      thinkingTokens: number | null;
    },
  ): void {
    if (!this.aiConfig.timingLogEnabled) {
      return;
    }

    this.logger.log(
      JSON.stringify({
        event: 'ai_issue_draft_timing',
        ...details,
      }),
    );
  }

  private async parseIssueDraftResponse(rawText: string): Promise<IIssueDraft> {
    const normalized = rawText.trim();
    const withoutCodeFence = normalized
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let payload: unknown;
    try {
      payload = JSON.parse(withoutCodeFence);
    } catch {
      throw new BadGatewayException(
        'The AI returned an unusable draft, please try again',
      );
    }

    if (typeof payload !== 'object' || payload === null) {
      throw new BadGatewayException(
        'The AI returned an unusable draft, please try again',
      );
    }

    const dto = plainToInstance(IssueDraftOutputDto, payload, {
      enableImplicitConversion: true,
    });
    const errors = await validate(dto);
    if (errors.length > 0) {
      throw new BadGatewayException(
        'The AI returned an unusable draft, please try again',
      );
    }

    const sanitizeText = (value: string): string =>
      value
        .split('')
        .filter((char) => {
          const code = char.charCodeAt(0);
          return (
            code >= 0x20 || code === 0x09 || code === 0x0a || code === 0x0d
          );
        })
        .join('')
        .trim();

    return {
      title: sanitizeText(dto.title),
      description: sanitizeText(dto.description),
      priority: dto.priority,
      priorityReason: sanitizeText(dto.priorityReason),
    };
  }
}
