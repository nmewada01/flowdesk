import { ConfigService } from '@nestjs/config';

const corsState = {
  allowedOrigins: ['http://localhost:4200'],
};

export function parseCorsOrigins(value: string): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function configureCorsOrigins(configService: ConfigService): void {
  corsState.allowedOrigins = parseCorsOrigins(
    configService.get<string>('CORS_ORIGINS') ?? 'http://localhost:4200',
  );
}

export function corsOrigin(
  origin: string | undefined,
  callback: (error: Error | null, allow?: boolean) => void,
): void {
  if (!origin || corsState.allowedOrigins.includes(origin)) {
    callback(null, true);
    return;
  }
  callback(new Error('Origin not allowed'), false);
}
