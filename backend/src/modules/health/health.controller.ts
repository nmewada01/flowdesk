import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { SkipThrottle } from '@nestjs/throttler';
import { Sequelize } from 'sequelize-typescript';

@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  @Get()
  getHealth(): { status: 'ok'; time: string } {
    return {
      status: 'ok',
      time: new Date().toISOString(),
    };
  }

  @Get('warm')
  async warm(): Promise<
    { status: 'ok'; db: 'ok'; time: string } | { status: 'ok'; db: 'error' }
  > {
    try {
      await this.sequelize.query('SELECT 1');
      return {
        status: 'ok',
        db: 'ok',
        time: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'ok',
        db: 'error',
      };
    }
  }
}
