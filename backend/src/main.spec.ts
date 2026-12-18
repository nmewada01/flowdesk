jest.mock('@nestjs/core', () => ({
  NestFactory: { create: jest.fn() },
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('./app.module', () => ({ AppModule: class AppModule {} }));
jest.mock('cookie-parser', () => () => jest.fn());

import { NestFactory } from '@nestjs/core';

describe('backend bootstrap', () => {
  it('configures the API, validation, response handling, cookies, CORS, and port', async () => {
    const app = {
      setGlobalPrefix: jest.fn(),
      use: jest.fn(),
      useGlobalPipes: jest.fn(),
      useGlobalInterceptors: jest.fn(),
      useGlobalFilters: jest.fn(),
      enableCors: jest.fn(),
      listen: jest.fn().mockResolvedValue(undefined),
      get: jest.fn().mockReturnValue({
        get: jest.fn((key: string, defaultValue?: string) =>
          key === 'FRONTEND_URL'
            ? ' https://app.example.com '
            : key === 'CORS_ORIGINS'
              ? ' https://legacy.example.com '
              : key === 'PORT'
                ? '4321'
                : defaultValue,
        ),
      }),
    };
    const createMock = jest
      .spyOn(NestFactory, 'create')
      .mockResolvedValue(app as never);
    const log = jest.spyOn(console, 'log').mockImplementation();

    try {
      jest.isolateModules(() => {
        jest.requireActual('./main');
      });
      await new Promise<void>((resolve) => setImmediate(resolve));

      expect(createMock).toHaveBeenCalledTimes(1);
      expect(app.setGlobalPrefix).toHaveBeenCalledWith('api');
      expect(app.use).toHaveBeenCalledWith(expect.any(Function));
      expect(app.useGlobalPipes).toHaveBeenCalledWith(
        expect.objectContaining({
          isTransformEnabled: true,
        }),
      );
      expect(app.useGlobalInterceptors).toHaveBeenCalledTimes(1);
      expect(app.useGlobalFilters).toHaveBeenCalledTimes(1);
      expect(app.enableCors).toHaveBeenCalledWith({
        origin: [
          'https://app.example.com',
          'https://legacy.example.com',
          'http://localhost:4200',
        ],
        credentials: true,
      });
      expect(app.listen).toHaveBeenCalledWith('4321');
    } finally {
      log.mockRestore();
    }
  });
});
