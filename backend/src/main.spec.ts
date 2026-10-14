jest.mock('@nestjs/core', () => ({
  NestFactory: { create: jest.fn() },
}));
jest.mock('./app.module', () => ({ AppModule: class AppModule {} }));
jest.mock('cookie-parser', () => () => jest.fn());

import { NestFactory } from '@nestjs/core';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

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
    };
    (NestFactory.create as jest.Mock).mockResolvedValue(app);
    process.env.CORS_ORIGINS =
      ' https://app.example.com, , http://localhost:4200 ';
    process.env.PORT = '4321';
    const log = jest.spyOn(console, 'log').mockImplementation();

    try {
      jest.isolateModules(() => {
        require('./main');
      });
      await new Promise<void>((resolve) => setImmediate(resolve));

      expect(NestFactory.create).toHaveBeenCalledTimes(1);
      expect(app.setGlobalPrefix).toHaveBeenCalledWith('api');
      expect(app.use).toHaveBeenCalledWith(expect.any(Function));
      expect(app.useGlobalPipes.mock.calls[0][0].constructor.name).toBe(
        'ValidationPipe',
      );
      expect(app.useGlobalInterceptors.mock.calls[0][0].constructor.name).toBe(
        TransformInterceptor.name,
      );
      expect(app.useGlobalFilters.mock.calls[0][0].constructor.name).toBe(
        AllExceptionsFilter.name,
      );
      expect(app.enableCors).toHaveBeenCalledWith({
        origin: ['https://app.example.com', 'http://localhost:4200'],
        credentials: true,
      });
      expect(app.listen).toHaveBeenCalledWith('4321');
    } finally {
      log.mockRestore();
      delete process.env.CORS_ORIGINS;
      delete process.env.PORT;
    }
  });
});
