import { AiConfig } from '@flowdesk/shared';
import { ConfigService } from '@nestjs/config';

function numberConfig(
  configService: ConfigService,
  key: string,
  defaultValue: number,
): number {
  const value = configService.get<string>(key);
  if (!value) return defaultValue;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : defaultValue;
}

export function createAiConfig(configService: ConfigService): AiConfig {
  return {
    provider:
      configService.get<string>('AI_PROVIDER')?.trim().toLowerCase() ?? '',
    apiKey: configService.get<string>('AI_API_KEY')?.trim() ?? '',
    model: configService.get<string>('AI_MODEL')?.trim() ?? '',
    timeoutMs: numberConfig(configService, 'AI_TIMEOUT_MS', 10_000),
    maxOutputTokens: numberConfig(
      configService,
      'AI_MAX_OUTPUT_TOKENS',
      500,
    ),
    retryBackoffMs: numberConfig(
      configService,
      'AI_RETRY_BACKOFF_MS',
      250,
    ),
    thinkingLevel:
      configService.get<string>('AI_THINKING_LEVEL')?.trim().toUpperCase() ??
      'LOW',
    timingLogEnabled:
      configService.get<string>('AI_TIMING_LOG') === 'true',
    dailyLimitPerUser: numberConfig(
      configService,
      'AI_DAILY_LIMIT_PER_USER',
      30,
    ),
  };
}

export function isAiConfigured(config: AiConfig): boolean {
  return Boolean(
    config.provider === 'gemini' && config.apiKey && config.model,
  );
}
