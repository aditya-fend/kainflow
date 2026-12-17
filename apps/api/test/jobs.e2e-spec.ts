import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { JobsWorkerService } from './../src/jobs/jobs-worker.service';
import { PrismaService } from './../src/prisma/prisma.service';

interface JobRunBody {
  id: string;
  bullJobId: string;
  queueName: string;
  name: string;
  status: 'QUEUED' | 'ACTIVE' | 'COMPLETED' | 'FAILED';
  attemptsMade: number;
  lastError: string | null;
  payload: Record<string, unknown> | null;
  result: {
    totalVariants?: number;
    okCount?: number;
    mismatchCount?: number;
    mismatches?: unknown[];
    orderId?: string;
    notificationId?: string;
    deduplicated?: boolean;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface JobListBody {
  items: JobRunBody[];
  meta: { total: number };
}

interface OrderBody {
  id: string;
  code: string;
  channel: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor<T>(
  probe: () => Promise<T | null | undefined>,
  { timeoutMs = 20000, intervalMs = 200 } = {},
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let lastValue: T | null | undefined = null;
  while (Date.now() < deadline) {
    lastValue = await probe();
    if (lastValue) {
      return lastValue;
    }
    await sleep(intervalMs);
  }
  throw new Error(
    `Kondisi tidak terpenuhi dalam ${timeoutMs}ms (terakhir: ${JSON.stringify(lastValue)})`,
  );
}

describe('Jobs, Worker, Redis (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let staffAgent: ReturnType<typeof request.agent>;

  const staffEmail = process.env.DEMO_STAFF_EMAIL ?? 'staff@kainflow.test';
  const staffPassword = process.env.DEMO_STAFF_PASSWORD ?? 'kainflow-staff-demo';

  const createdJobRunIds: string[] = [];
  let testFabricId: string | null = null;
  let testVariantId: string | null = null;
  let testOrderId: string | null = null;

  async function waitForJobRun(
    id: string,
    predicate: (run: JobRunBody) => boolean,
  ): Promise<JobRunBody> {
    return waitFor(async () => {
      const run = await prisma.jobRun.findUnique({ where: { id } });
      if (!run) {
        return null;
      }
      const body = run as unknown as JobRunBody;
      return predicate(body) ? body : null;
    });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    app.get(JobsWorkerService).start();

    staffAgent = request.agent(app.getHttpServer());
    await staffAgent
      .post('/api/auth/login')
      .send({ email: staffEmail, password: staffPassword })
      .expect(200);
  });

  afterAll(async () => {
    if (prisma) {
      if (testOrderId) {
        await prisma.notification.deleteMany({ where: { orderId: testOrderId } });
        await prisma.auditLog.deleteMany({
          where: { entityType: 'Order', entityId: testOrderId },
        });
        await prisma.stockMovement.deleteMany({
          where: { orderId: testOrderId },
        });
        await prisma.jobRun.deleteMany({
          where: { bullJobId: `order-confirmed-${testOrderId}` },
        });
        await prisma.order.deleteMany({ where: { id: testOrderId } });
      }
      if (createdJobRunIds.length > 0) {
        await prisma.auditLog.deleteMany({
          where: {
            entityType: 'JobRun',
            entityId: { in: createdJobRunIds },
          },
        });
        await prisma.jobRun.deleteMany({
          where: { id: { in: createdJobRunIds } },
        });
      }
      if (testVariantId) {
        await prisma.stockMovement.deleteMany({
          where: { variantId: testVariantId },
        });
        await prisma.fabricVariant.deleteMany({
          where: { id: testVariantId },
        });
      }
      if (testFabricId) {
        await prisma.fabric.deleteMany({ where: { id: testFabricId } });
      }
    }
    await app.close();
  });

  it('requires auth for the jobs endpoints', async () => {
    await request(app.getHttpServer()).get('/api/admin/jobs').expect(401);
    await request(app.getHttpServer())
      .post('/api/admin/jobs/reconciliation')
      .send({})
      .expect(401);
    await request(app.getHttpServer())
      .post(`/api/admin/jobs/${randomUUID()}/retry`)
      .expect(401);
  });

  it('triggers stock reconciliation, processes it via worker, and records audit', async () => {
    const res = await staffAgent
      .post('/api/admin/jobs/reconciliation')
      .send({})
      .expect(201);
    const created = res.body as JobRunBody;
    createdJobRunIds.push(created.id);

    expect(created.name).toBe('stock-reconciliation');
    expect(['QUEUED', 'ACTIVE']).toContain(created.status);
    expect(created.bullJobId).toMatch(/^stock-reconciliation-/);
    expect(created.payload?.triggerId).toEqual(expect.any(String));

    const completed = await waitForJobRun(
      created.id,
      (run) => run.status === 'COMPLETED',
    );
    expect(completed.attemptsMade).toBe(1);
    expect(completed.result).toMatchObject({
      totalVariants: expect.any(Number),
      okCount: expect.any(Number),
      mismatchCount: 0,
      mismatches: [],
    });
    expect(completed.result?.totalVariants).toBeGreaterThan(0);

    const audits = await prisma.auditLog.findMany({
      where: {
        entityType: 'JobRun',
        entityId: created.id,
        action: 'RECONCILIATION_TRIGGERED',
      },
    });
    expect(audits).toHaveLength(1);

    const list = await staffAgent
      .get('/api/admin/jobs')
      .query({ name: 'stock-reconciliation', status: 'COMPLETED' })
      .expect(200);
    const body = list.body as JobListBody;
    expect(body.items.some((item) => item.id === created.id)).toBe(true);
    expect(body.meta.total).toBeGreaterThanOrEqual(1);

    await staffAgent
      .post(`/api/admin/jobs/${created.id}/retry`)
      .expect(409);
  });

  it('retries a deterministically failed demo job until it completes', async () => {
    const trigger = await staffAgent
      .post('/api/admin/jobs/reconciliation')
      .send({ simulateFailure: true })
      .expect(201);
    const created = trigger.body as JobRunBody;
    createdJobRunIds.push(created.id);
    expect(created.payload?.simulateFailure).toBe(true);

    const failed = await waitForJobRun(
      created.id,
      (run) => run.status === 'FAILED',
    );
    expect(failed.attemptsMade).toBe(3);
    expect(failed.lastError).toContain('Simulasi kegagalan job (demo)');

    const filtered = await staffAgent
      .get('/api/admin/jobs')
      .query({ status: 'FAILED', name: 'stock-reconciliation' })
      .expect(200);
    expect(
      (filtered.body as JobListBody).items.some((item) => item.id === created.id),
    ).toBe(true);

    const retried = await staffAgent
      .post(`/api/admin/jobs/${created.id}/retry`)
      .expect(200);
    const retriedBody = retried.body as JobRunBody;
    // Worker bisa langsung mengambil job sebelum respons HTTP selesai.
    expect(['QUEUED', 'ACTIVE']).toContain(retriedBody.status);
    expect(retriedBody.lastError).toBeNull();
    expect(retriedBody.payload?.simulateFailure).toBeUndefined();

    const completed = await waitForJobRun(
      created.id,
      (run) => run.status === 'COMPLETED',
    );
    expect(completed.attemptsMade).toBe(1);
    expect(completed.lastError).toBeNull();
    expect(completed.result?.mismatchCount).toBe(0);

    const retryAudit = await prisma.auditLog.findFirst({
      where: {
        entityType: 'JobRun',
        entityId: created.id,
        action: 'JOB_RETRIED',
      },
    });
    expect(retryAudit).not.toBeNull();

    await staffAgent
      .post(`/api/admin/jobs/${randomUUID()}/retry`)
      .expect(404);
  });

  it('enqueues order-confirmed after order creation and creates one notification', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const fabric = await prisma.fabric.create({
      data: {
        name: `Kain Job E2E ${suffix}`,
        slug: `e2e-job-${suffix}`,
        description: 'Kain sintetis untuk pengujian job.',
        category: 'E2E',
        variants: {
          create: [
            {
              sku: `E2E-JOB-${suffix}`,
              colorName: 'Merah',
              stockMeters: 20,
              metersPerRoll: 20,
              pricePerMeterEcer: '10000.00',
              pricePerRoll: '180000.00',
              minEcerMeters: 1,
            },
          ],
        },
      },
      include: { variants: true },
    });
    testFabricId = fabric.id;
    testVariantId = fabric.variants[0].id;

    const orderRes = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        customerName: 'Rina Wijaya',
        customerPhone: '081234567890',
        customerAddress: 'Jl. Contoh No. 10, Bandung',
        items: [
          { variantId: testVariantId, unit: 'METER', quantity: 2 },
        ],
      })
      .expect(201);
    const order = orderRes.body as OrderBody;
    testOrderId = order.id;

    const notification = await waitFor(() =>
      prisma.notification.findFirst({
        where: { orderId: order.id, type: 'ORDER_CONFIRMED' },
      }),
    );
    expect(notification?.payload).toMatchObject({
      orderId: order.id,
      code: order.code,
      channel: 'STOREFRONT',
    });

    const jobRun = await waitForJobRun(
      (
        await prisma.jobRun.findUniqueOrThrow({
          where: { bullJobId: `order-confirmed-${order.id}` },
        })
      ).id,
      (run) => run.status === 'COMPLETED',
    );
    expect(jobRun.attemptsMade).toBe(1);
    expect(jobRun.result).toMatchObject({
      orderId: order.id,
      type: 'ORDER_CONFIRMED',
      deduplicated: false,
    });

    expect(
      await prisma.notification.count({
        where: { orderId: order.id, type: 'ORDER_CONFIRMED' },
      }),
    ).toBe(1);
  });
});
