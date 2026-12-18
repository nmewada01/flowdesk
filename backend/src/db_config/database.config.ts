import { ConfigService } from '@nestjs/config';

export function createDatabaseConfig(configService: ConfigService) {
  return {
    dialect: 'postgres' as const,
    host: configService.getOrThrow<string>('DB_SERVER'),
    port: Number(configService.getOrThrow<string>('DB_PORT')),
    username: configService.getOrThrow<string>('DB_USERNAME'),
    password: configService.getOrThrow<string>('DB_PASSWORD'),
    database: configService.getOrThrow<string>('DB_NAME'),
    dialectOptions:
      configService.get<string>('DB_SSL') === 'true'
        ? { ssl: true }
        : undefined,
  };
}
