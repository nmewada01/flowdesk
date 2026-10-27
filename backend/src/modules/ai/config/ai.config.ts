import { AiConfig } from '@flowdesk/shared';

export const aiConfig: AiConfig = {
  provider: (process.env.AI_PROVIDER ?? '').trim().toLowerCase(),
  apiKey: (process.env.AI_API_KEY ?? '').trim(),
  model: (process.env.AI_MODEL ?? '').trim(),
  timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 10000),
  maxOutputTokens: Number(process.env.AI_MAX_OUTPUT_TOKENS ?? 500),
  retryBackoffMs: Number(process.env.AI_RETRY_BACKOFF_MS ?? 250),
  thinkingLevel: (process.env.AI_THINKING_LEVEL ?? 'LOW').trim().toUpperCase(),
  timingLogEnabled: process.env.AI_TIMING_LOG === 'true',
  dailyLimitPerUser: Number(process.env.AI_DAILY_LIMIT_PER_USER ?? 30),
};

export function isAiConfigured(): boolean {
  return Boolean(
    aiConfig.provider === 'gemini' && aiConfig.apiKey && aiConfig.model,
  );
}
