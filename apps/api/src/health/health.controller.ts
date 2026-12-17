import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Public } from '../auth/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { pingRedis, type DependencyStatus } from './redis-health';

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  timestamp: string;
  checks: {
    database: DependencyStatus;
    redis: DependencyStatus;
  };
}

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHealth(): Promise<HealthResponse> {
    const [database, redis] = await Promise.all([
      this.checkDatabase(),
      pingRedis(),
    ]);

    const base = {
      service: 'kainflow-api',
      timestamp: new Date().toISOString(),
      checks: { database, redis },
    };

    if (database === 'down') {
      throw new ServiceUnavailableException({
        ...base,
        status: 'error',
      });
    }

    return {
      ...base,
      status: redis === 'ok' ? 'ok' : 'degraded',
    };
  }

  private async checkDatabase(): Promise<DependencyStatus> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return 'ok';
    } catch {
      return 'down';
    }
  }
}
