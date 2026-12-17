import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';
import { pingRedis } from './redis-health';

jest.mock('./redis-health', () => ({
  pingRedis: jest.fn(),
}));

const mockedPingRedis = pingRedis as jest.MockedFunction<typeof pingRedis>;

describe('HealthController', () => {
  let controller: HealthController;
  let queryRaw: jest.Mock;

  beforeEach(async () => {
    queryRaw = jest.fn().mockResolvedValue([{ '?column?': 1 }]);
    mockedPingRedis.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: { $queryRaw: queryRaw } }],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('returns ok status when database and Redis are healthy', async () => {
    mockedPingRedis.mockResolvedValue('ok');

    const result = await controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('kainflow-api');
    expect(result.checks).toEqual({ database: 'ok', redis: 'ok' });
    expect(new Date(result.timestamp).toString()).not.toBe('Invalid Date');
  });

  it('reports degraded status when Redis is down but database is healthy', async () => {
    mockedPingRedis.mockResolvedValue('down');

    const result = await controller.getHealth();

    expect(result.status).toBe('degraded');
    expect(result.checks).toEqual({ database: 'ok', redis: 'down' });
  });

  it('throws 503 when the database is unreachable', async () => {
    queryRaw.mockRejectedValue(new Error('connection refused'));
    mockedPingRedis.mockResolvedValue('down');

    await expect(controller.getHealth()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
