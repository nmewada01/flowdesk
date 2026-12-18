// © 2026 Naresh Mewada. All rights reserved. This repository is public for portfolio and evaluation purposes only. Copying, redistribution, or reuse without permission is not permitted.
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import 'dotenv/config';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { parseCorsOrigins } from './common/config/cors-origin';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  const configuredOrigins = [
    configService.get<string>('FRONTEND_URL'),
    configService.get<string>('CORS_ORIGINS'),
    'http://localhost:4200',
  ]
    .filter((origin): origin is string => Boolean(origin))
    .join(',');
  const allowedOrigins = parseCorsOrigins(configuredOrigins);
  app.enableCors({ origin: allowedOrigins, credentials: true });
  const port = configService.get<string>('PORT') ?? '3000';
  await app.listen(port);
}
bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
