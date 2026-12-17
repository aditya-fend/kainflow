import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { JobsService, orderConfirmedJobId } from './jobs.service';

type AuditMock = {
  record: jest.Mock;
};

function createService() {
  const prisma = {
    jobRun: {
      upsert: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const audit: AuditMock = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new JobsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
  );
  return { service, prisma, audit };
}

function setQueue(service: JobsService, queue: unknown): void {
  (service as unknown as { queue: unknown }).queue = queue;
}

describe('JobsService', () => {
  it('builds deterministic BullMQ-safe job ids for order-confirmed', () => {
    expect(orderConfirmedJobId('abc-123')).toBe('order-confirmed-abc-123');
  });

  it('records enqueue failures on the JobRun without throwing', async () => {
    const { service, prisma } = createService();
    const close = jest.fn().mockResolvedValue(undefined);
    setQueue(service, {
      add: jest.fn().mockRejectedValue(new Error('connect ECONNREFUSED')),
      close,
      on: jest.fn(),
    });

    await expect(
      service.enqueueOrderConfirmed({
        id: 'order-1',
        code: 'KF-20261218-0001',
        channel: 'STOREFRONT',
      }),
    ).resolves.toBeUndefined();

    expect(prisma.jobRun.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { bullJobId: 'order-confirmed-order-1' },
      }),
    );
    expect(prisma.jobRun.update).toHaveBeenCalledWith({
      where: { bullJobId: 'order-confirmed-order-1' },
      data: expect.objectContaining({
        status: 'FAILED',
        lastError: expect.stringContaining('Gagal enqueue ke Redis'),
      }),
    });
    expect(close).toHaveBeenCalled();
  });
});
