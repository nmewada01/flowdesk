export interface LlmCompletionResult {
  text: string;
  inputTokens?: number;
  outputTokens?: number;
  thinkingTokens?: number;
  httpStatus: number;
  retryAttempts: number;
}

export interface LlmRequestOptions {
  maxTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  model?: string;
  temperature?: number;
  thinkingLevel?: string;
  retryLimit?: number;
  retryBackoffMs?: number;
  useResponseSchema?: boolean;
}

export const AI_LLM_CLIENT = Symbol('AI_LLM_CLIENT');

export class LlmProviderError extends Error {
  constructor(
    readonly httpStatus: number,
    readonly retryAttempts: number,
  ) {
    super(`AI provider request failed with HTTP ${httpStatus}`);
    this.name = 'LlmProviderError';
  }
}

export class LlmTimeoutError extends Error {
  constructor() {
    super('AI provider request timed out');
    this.name = 'LlmTimeoutError';
  }
}

export abstract class LlmClient {
  abstract complete(
    systemPrompt: string,
    userMessage: string,
    options?: LlmRequestOptions,
  ): Promise<LlmCompletionResult>;
}

export interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
}

export interface GeminiRequestContext {
  systemPrompt: string;
  userMessage: string;
  options: LlmRequestOptions;
  model: string;
  controller: AbortController;
  timeout: Promise<never>;
  timeoutMs: number;
  retryLimit: number;
  requestStartedAt: number;
}
