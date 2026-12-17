import type { Job } from 'bullmq';
import { JobRunStatus } from '../generated/prisma/enums';
import { JobsProcessorService } from './jobs-processor.service';
import type {
  OrderConfirmedPayload,
  StockReconciliationPayload,
} from './jobs.types';
import type { JobName } from './jobs.constants';

interface NotificationRecord {
  id: string;
  orderId: string;
  type: string;
  payload: unknown;
}

function makePrismaMock() {
  const notifications: NotificationRecord[] = [];
  let notificationSeq = 0;

  const prisma = {
    jobRun: {
      upsert: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    },
    order: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'order-1',
        code: 'KF-20261218-0001',
        channel: 'STOREFRONT',
      }),
    },
    notification: {
      findFirst: jest.fn(
        async ({ where }: { where: { orderId: string; type: string } }) =>
          notifications.find(
            (row) =>
              row.orderId === where.orderId && row.type === where.type,
          ) ?? null,
      ),
      create: jest.fn(
        async ({
          data,
        }: {
          data: { orderId: string; type: string; payload: unknown };
        }) => {
          notificationSeq += 1;
          const record = { id: `notif-${notificationSeq}`, ...data };
          notifications.push(record);
          return { id: record.id };
        },
      ),
    },
    fabricVariant: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'variant-1',
          sku: 'CC30-PUTIH',
          colorName: 'Putih',
          motifName: null,
          stockMeters: 50,
          fabric: { name: 'Cotton Combed 30s' },
        },
      ]),
    },
    stockMovement: {
      groupBy: jest.fn().mockResolvedValue([
        { variantId: 'variant-1', _sum: { deltaMeters: 50 } },
      ]),
    },
    $transaction: jest.fn(async (operations: Array<Promise<unknown>>) =>
      Promise.all(operations),
    ),
  };

  return { prisma, notifications };
}

function makeJob(
  name: JobName,
  data: OrderConfirmedPayload | StockReconciliationPayload,
): Job<OrderConfirmedPayload | StockReconciliationPayload, never, JobName> {
  return {
    id: `${name}-test-id`,
    name,
    queueName: 'kainflow-jobs',
    data,
  } as unknown as Job<
    OrderConfirmedPayload | StockReconciliationPayload,
    never,
    JobName
  >;
}

describe('JobsProcessorService', () => {
  it('creates an ORDER_CONFIRMED notification once (idempotent handler)', async () => {
    const { prisma, notifications } = makePrismaMock();
    const service = new JobsProcessorService(
      prisma as unknown as ConstructorParameters<typeof JobsProcessorService>[0],
    );

    const payload: OrderConfirmedPayload = {
      orderId: 'order-1',
      code: 'KF-20261218-0001',
      channel: 'STOREFRONT',
    };

    const first = await service.handleOrderConfirmed(payload);
    const second = await service.handleOrderConfirmed(payload);

    expect(first.deduplicated).toBe(false);
    expect(second.deduplicated).toBe(true);
    expect(second.notificationId).toBe(first.notificationId);
    expect(prisma.notification.create).toHaveBeenCalledTimes(1);
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toMatchObject({
      orderId: 'order-1',
      type: 'ORDER_CONFIRMED',
    });
  });

  it('updates JobRun to ACTIVE then COMPLETED when processing succeeds', async () => {
    const { prisma } = makePrismaMock();
    const service = new JobsProcessorService(
      prisma as unknown as ConstructorParameters<typeof JobsProcessorService>[0],
    );

    const job = makeJob('order-confirmed', {
      orderId: 'order-1',
      code: 'KF-20261218-0001',
      channel: 'STOREFRONT',
    });

    const result = await service.process(job);

    expect(prisma.jobRun.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { bullJobId: 'order-confirmed-test-id' },
        update: expect.objectContaining({ status: JobRunStatus.ACTIVE }),
      }),
    );
    expect(prisma.jobRun.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { bullJobId: 'order-confirmed-test-id' },
        data: expect.objectContaining({
          status: JobRunStatus.COMPLETED,
          lastError: null,
        }),
      }),
    );
    expect(result).toMatchObject({
      orderId: 'order-1',
      deduplicated: false,
    });
  });

  it('records reconciliation summary in JobRun.result', async () => {
    const { prisma } = makePrismaMock();
    const service = new JobsProcessorService(
      prisma as unknown as ConstructorParameters<typeof JobsProcessorService>[0],
    );

    const job = makeJob('stock-reconciliation', {
      triggerId: 'trigger-1',
      requestedBy: null,
    });

    const result = await service.process(job);

    expect(result).toMatchObject({
      totalVariants: 1,
      okCount: 1,
      mismatchCount: 0,
    });
    expect(prisma.jobRun.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: JobRunStatus.COMPLETED,
          result: expect.objectContaining({ mismatchCount: 0 }),
        }),
      }),
    );
  });

  it('throws the demo failure error so BullMQ retries the job', async () => {
    const { prisma } = makePrismaMock();
    const service = new JobsProcessorService(
      prisma as unknown as ConstructorParameters<typeof JobsProcessorService>[0],
    );

    await expect(
      service.handleOrderConfirmed({
        orderId: 'order-1',
        code: 'KF-20261218-0001',
        channel: 'STOREFRONT',
        simulateFailure: true,
      }),
    ).rejects.toThrow('Simulasi kegagalan job (demo)');

    expect(prisma.notification.create).not.toHaveBeenCalled();
  });
});
