import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiConfig } from '@flowdesk/shared';
import { createAiConfig } from '../config/ai.config';
import {
  LlmClient,
  LlmProviderError,
  LlmTimeoutError,
  LlmCompletionResult,
  LlmRequestOptions,
  GeminiResponse,
  GeminiRequestContext,
} from './llm-client';
import { GEMINI_LLM_CONSTANTS } from '../../../common/interface/ai.interface';

function waitBeforeRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timeoutId);
      reject(new LlmTimeoutError());
    };
    const timeoutId = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);

    if (signal.aborted) {
      onAbort();
      return;
    }

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function validateConfiguration(config: AiConfig): void {
  if (config.provider !== 'gemini') {
    throw new Error('Unsupported AI provider configured');
  }
  if (!config.apiKey) {
    throw new Error('No AI API key configured');
  }
  if (!config.model) {
    throw new Error('No AI model configured');
  }
}

function createRequestBody(
  systemPrompt: string,
  userMessage: string,
  options: LlmRequestOptions,
  config: AiConfig,
): string {
  return JSON.stringify({
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userMessage }],
      },
    ],
    generationConfig: {
      temperature: options.temperature ?? 0.1,
      maxOutputTokens: options.maxTokens ?? config.maxOutputTokens,
      responseMimeType: 'application/json',
      thinkingConfig: {
        thinkingLevel: options.thinkingLevel ?? config.thinkingLevel,
      },
      ...(options.useResponseSchema === false
        ? {}
        : {
            responseSchema: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                description: { type: 'STRING' },
                priority: {
                  type: 'STRING',
                  enum: ['low', 'medium', 'high', 'urgent'],
                },
                priorityReason: { type: 'STRING' },
              },
              required: ['title', 'description', 'priority', 'priorityReason'],
              propertyOrdering: [
                'title',
                'description',
                'priority',
                'priorityReason',
              ],
            },
          }),
    },
  });
}

async function retryAfterTransientFailure(
  response: Response,
  retryCount: number,
  retryLimit: number,
  options: LlmRequestOptions,
  timeoutMs: number,
  requestStartedAt: number,
  signal: AbortSignal,
  config: AiConfig,
): Promise<number | null> {
  if (
    (response.status !== 429 && response.status !== 503) ||
    retryCount >= retryLimit
  ) {
    return null;
  }
  const delayMs = Math.min(
    options.retryBackoffMs ?? config.retryBackoffMs,
    Math.max(0, timeoutMs - (Date.now() - requestStartedAt)),
  );
  await waitBeforeRetry(delayMs, signal);
  return retryCount + 1;
}

async function parseCompletion(
  response: Response,
  timeout: Promise<never>,
  retryAttempts: number,
): Promise<LlmCompletionResult> {
  const data = (await Promise.race([response.json(), timeout])) as
    GeminiResponse | undefined;
  const text = data?.candidates
    ?.flatMap((candidate) => candidate.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('');
  if (!text?.trim()) {
    throw new Error('Gemini response was empty');
  }
  return {
    text,
    inputTokens:
      typeof data?.usageMetadata?.promptTokenCount === 'number'
        ? data.usageMetadata.promptTokenCount
        : undefined,
    outputTokens:
      typeof data?.usageMetadata?.candidatesTokenCount === 'number'
        ? data.usageMetadata.candidatesTokenCount
        : undefined,
    thinkingTokens:
      typeof data?.usageMetadata?.thoughtsTokenCount === 'number'
        ? data.usageMetadata.thoughtsTokenCount
        : undefined,
    httpStatus: response.status,
    retryAttempts,
  };
}

@Injectable()
export class GeminiLlmClient extends LlmClient {
  private readonly aiConfig: AiConfig;

  constructor(configService: ConfigService) {
    super();
    this.aiConfig = createAiConfig(configService);
  }

  async complete(
    systemPrompt: string,
    userMessage: string,
    options: LlmRequestOptions = {},
  ): Promise<LlmCompletionResult> {
    validateConfiguration(this.aiConfig);
    const model = (options.model ?? this.aiConfig.model).replace(
      /^models\//,
      '',
    );
    const controller = new AbortController();
    const onCallerAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onCallerAbort, { once: true });
    if (options.signal?.aborted) {
      controller.abort();
    }
    const timeoutMs = Math.max(
      0,
      options.timeoutMs ?? this.aiConfig.timeoutMs,
    );
    let rejectTimeout!: (error: LlmTimeoutError) => void;
    const timeout = new Promise<never>((_, reject) => {
      rejectTimeout = reject;
    });
    const timeoutId = setTimeout(() => {
      controller.abort();
      rejectTimeout(new LlmTimeoutError());
    }, timeoutMs);
    const requestStartedAt = Date.now();
    const retryLimit = Math.min(
      GEMINI_LLM_CONSTANTS.MAX_TRANSIENT_RETRIES,
      Math.max(
        0,
        options.retryLimit ?? GEMINI_LLM_CONSTANTS.MAX_TRANSIENT_RETRIES,
      ),
    );

    try {
      return await this.completeWithRetries(
        {
          systemPrompt,
          userMessage,
          options,
          model,
          controller,
          timeout,
          timeoutMs,
          retryLimit,
          requestStartedAt,
        },
        this.aiConfig,
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new LlmTimeoutError();
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
      options.signal?.removeEventListener('abort', onCallerAbort);
    }
  }

  private async completeWithRetries(
    context: GeminiRequestContext,
    config: AiConfig,
  ): Promise<LlmCompletionResult> {
    const {
      systemPrompt,
      userMessage,
      options,
      model,
      controller,
      timeout,
      timeoutMs,
      retryLimit,
      requestStartedAt,
    } = context;
    let retryCount = 0;
    const body = createRequestBody(systemPrompt, userMessage, options, config);
    while (true) {
      const response = await Promise.race([
        fetch(
          `${GEMINI_LLM_CONSTANTS.BASE_URL}/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.apiKey,
            },
            signal: controller.signal,
            body,
          },
        ),
        timeout,
      ]);
      if (!response.ok) {
        const nextRetryCount = await retryAfterTransientFailure(
          response,
          retryCount,
          retryLimit,
          options,
          timeoutMs,
          requestStartedAt,
          controller.signal,
          config,
        );
        if (nextRetryCount !== null) {
          retryCount = nextRetryCount;
          continue;
        }
        throw new LlmProviderError(response.status, retryCount);
      }
      return parseCompletion(response, timeout, retryCount);
    }
  }
}
