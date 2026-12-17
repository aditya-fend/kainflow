import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from './../src/prisma/prisma.service';

interface OrderItemBody {
  id: string;
  variantId: string;
  snapshotName: string;
  snapshotSku: string;
  snapshotVariantLabel: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  metersPerUnitSnapshot: number;
  lineTotal: number;
}

interface OrderBody {
  id: string;
  code: string;
  channel: string;
  status: string;
  paymentStatus: string;
  customerName: string;
  customerAddress: string | null;
  totalAmount: number;
  createdById: string | null;
  createdBy: { id: string; name: string; email: string } | null;
  confirmedAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  items: OrderItemBody[];
}

interface OrderDetailBody extends OrderBody {
  auditLogs: Array<{ id: string; action: string; actor: { id: string } | null }>;
}

interface UserBody {
  id: string;
  email: string;
  name: string;
  role: string;
}

const STOREFRONT_CUSTOMER = {
  customerName: 'Rina Wijaya',
  customerPhone: '081234567890',
  customerAddress: 'Jl. Contoh No. 10, Bandung',
};

describe('Orders, Auth, RBAC, Admin (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let fabricId: string;
  let fabricSlug: string;
  let variantA: { id: string; sku: string };
  let variantB: { id: string; sku: string };
  let variantC: { id: string; sku: string };
  let variantD: { id: string; sku: string };
  const testVariantIds: string[] = [];

  const adminEmail = process.env.DEMO_ADMIN_EMAIL ?? 'admin@kainflow.test';
  const adminPassword = process.env.DEMO_ADMIN_PASSWORD ?? 'kainflow-admin-demo';
  const staffEmail = process.env.DEMO_STAFF_EMAIL ?? 'staff@kainflow.test';
  const staffPassword = process.env.DEMO_STAFF_PASSWORD ?? 'kainflow-staff-demo';

  async function stockOf(variantId: string): Promise<number> {
    const variant = await prisma.fabricVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: { stockMeters: true },
    });
    return variant.stockMeters;
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    fabricSlug = `e2e-kain-${suffix}`;
    const fabric = await prisma.fabric.create({
      data: {
        name: `Kain E2E ${suffix}`,
        slug: fabricSlug,
        description: 'Kain sintetis khusus pengujian integrasi.',
        category: 'E2E',
        variants: {
          create: [
            {
              sku: `E2E-${suffix}-A`,
              colorName: 'Merah',
              motifName: null,
              stockMeters: 50,
              metersPerRoll: 20,
              pricePerMeterEcer: '10000.00',
              pricePerRoll: '180000.00',
              minEcerMeters: 2,
            },
            {
              sku: `E2E-${suffix}-B`,
              colorName: 'Biru',
              motifName: null,
              stockMeters: 10,
              metersPerRoll: 20,
              pricePerMeterEcer: '10000.00',
              pricePerRoll: '180000.00',
              minEcerMeters: 2,
            },
            {
              sku: `E2E-${suffix}-C`,
              colorName: 'Hijau',
              motifName: null,
              stockMeters: 20,
              metersPerRoll: 20,
              pricePerMeterEcer: '10000.00',
              pricePerRoll: '180000.00',
              minEcerMeters: 2,
            },
            {
              sku: `E2E-${suffix}-D`,
              colorName: 'Kuning',
              motifName: null,
              stockMeters: 100,
              metersPerRoll: 20,
              pricePerMeterEcer: '10000.00',
              pricePerRoll: '180000.00',
              minEcerMeters: 2,
            },
          ],
        },
      },
      include: { variants: { orderBy: { sku: 'asc' } } },
    });

    fabricId = fabric.id;
    const byColor = new Map(
      fabric.variants.map((variant) => [variant.colorName, variant]),
    );
    variantA = byColor.get('Merah')!;
    variantB = byColor.get('Biru')!;
    variantC = byColor.get('Hijau')!;
    variantD = byColor.get('Kuning')!;
    testVariantIds.push(
      variantA.id,
      variantB.id,
      variantC.id,
      variantD.id,
    );
  });

  afterAll(async () => {
    const orders = await prisma.order.findMany({
      where: { items: { some: { variantId: { in: testVariantIds } } } },
      select: { id: true },
    });
    const orderIds = orders.map((order) => order.id);

    await prisma.auditLog.deleteMany({
      where: { entityType: 'Order', entityId: { in: orderIds } },
    });
    await prisma.jobRun.deleteMany({
      where: {
        bullJobId: {
          in: orderIds.map((orderId) => `order-confirmed-${orderId}`),
        },
      },
    });
    await prisma.stockMovement.deleteMany({
      where: { variantId: { in: testVariantIds } },
    });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.fabricVariant.deleteMany({
      where: { id: { in: testVariantIds } },
    });
    await prisma.fabric.deleteMany({ where: { id: fabricId } });
    await app.close();
  });

  let storefrontOrder: OrderBody;
  let staffAgent: ReturnType<typeof request.agent>;
  let adminAgent: ReturnType<typeof request.agent>;
  let staffUser: UserBody;
  let adminUser: UserBody;

  it('creates a storefront order, reserves stock, records movement and audit', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        ...STOREFRONT_CUSTOMER,
        note: 'Tes order storefront',
        items: [{ variantId: variantA.id, unit: 'METER', quantity: 3 }],
      })
      .expect(201);

    storefrontOrder = res.body as OrderBody;
    expect(storefrontOrder.code).toMatch(/^KF-\d{8}-\d{4}$/);
    expect(storefrontOrder).toMatchObject({
      channel: 'STOREFRONT',
      status: 'PENDING',
      paymentStatus: 'UNPAID',
      totalAmount: 30000,
      createdById: null,
      createdBy: null,
    });
    expect(storefrontOrder.items).toHaveLength(1);
    expect(storefrontOrder.items[0]).toMatchObject({
      variantId: variantA.id,
      snapshotSku: variantA.sku,
      snapshotName: expect.stringContaining('Kain E2E'),
      snapshotVariantLabel: 'Merah',
      unit: 'METER',
      quantity: 3,
      unitPrice: 10000,
      metersPerUnitSnapshot: 1,
      lineTotal: 30000,
    });

    expect(await stockOf(variantA.id)).toBe(47);

    const movements = await prisma.stockMovement.findMany({
      where: { orderId: storefrontOrder.id },
    });
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
      variantId: variantA.id,
      type: 'ORDER_RESERVE',
      deltaMeters: -3,
      balanceAfter: 47,
      createdById: null,
    });

    const audits = await prisma.auditLog.findMany({
      where: { entityType: 'Order', entityId: storefrontOrder.id },
    });
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      action: 'ORDER_CREATED',
      actorId: null,
    });
  });

  it('rejects client-supplied price fields and missing storefront address', async () => {
    const before = await stockOf(variantA.id);

    await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [
          {
            variantId: variantA.id,
            unit: 'METER',
            quantity: 2,
            unitPrice: 1,
            lineTotal: 2,
          },
        ],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerName: 'Tanpa Alamat',
        customerPhone: '081234567890',
        customerAddress: 'Jln',
        items: [{ variantId: variantA.id, unit: 'METER', quantity: 2 }],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerName: 'Tanpa Alamat',
        customerPhone: '081234567890',
        items: [{ variantId: variantA.id, unit: 'METER', quantity: 2 }],
      })
      .expect(400);

    expect(await stockOf(variantA.id)).toBe(before);
  });

  it('aggregates duplicate variant lines before checking stock', async () => {
    const before = await stockOf(variantA.id);
    expect(before).toBe(47);
    const ordersBefore = await prisma.order.count();

    // 10 m ecer + 2 roll (40 m) = 50 m > 47 m, even though each line alone fits.
    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [
          { variantId: variantA.id, unit: 'METER', quantity: 10 },
          { variantId: variantA.id, unit: 'ROLL', quantity: 2 },
        ],
      })
      .expect(409);

    expect(await stockOf(variantA.id)).toBe(before);
    expect(await prisma.order.count()).toBe(ordersBefore);

    const res = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [
          { variantId: variantA.id, unit: 'METER', quantity: 10 },
          { variantId: variantA.id, unit: 'ROLL', quantity: 1 },
        ],
      })
      .expect(201);

    const order = res.body as OrderBody;
    expect(order.totalAmount).toBe(280000);
    expect(order.items).toHaveLength(2);
    expect(await stockOf(variantA.id)).toBe(17);

    const movements = await prisma.stockMovement.findMany({
      where: { orderId: order.id },
    });
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
      variantId: variantA.id,
      type: 'ORDER_RESERVE',
      deltaMeters: -30,
      balanceAfter: 17,
    });
  });

  it('rejects an insufficient-stock order without side effects', async () => {
    const before = await stockOf(variantB.id);
    expect(before).toBe(10);
    const ordersBefore = await prisma.order.count();
    const movementsBefore = await prisma.stockMovement.count();

    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [{ variantId: variantB.id, unit: 'METER', quantity: 11 }],
      })
      .expect(409);

    expect(await stockOf(variantB.id)).toBe(before);
    expect(await prisma.order.count()).toBe(ordersBefore);
    expect(await prisma.stockMovement.count()).toBe(movementsBefore);
  });

  it('enforces MoQ ecer and valid units', async () => {
    await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [{ variantId: variantB.id, unit: 'METER', quantity: 1 }],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [{ variantId: variantB.id, unit: 'KILO', quantity: 5 }],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [],
      })
      .expect(400);
  });

  it('returns the same order when Idempotency-Key is repeated', async () => {
    const key = randomUUID();
    const payload = {
      ...STOREFRONT_CUSTOMER,
      items: [{ variantId: variantC.id, unit: 'METER', quantity: 5 }],
    };

    const first = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', key)
      .send(payload)
      .expect(201);
    const firstOrder = first.body as OrderBody;

    const second = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', key)
      .send(payload)
      .expect(201);
    const secondOrder = second.body as OrderBody;

    expect(secondOrder.id).toBe(firstOrder.id);
    expect(await stockOf(variantC.id)).toBe(15);
    expect(
      await prisma.stockMovement.count({ where: { orderId: firstOrder.id } }),
    ).toBe(1);
    expect(
      await prisma.auditLog.count({
        where: { entityType: 'Order', entityId: firstOrder.id },
      }),
    ).toBe(1);
  });

  it('handles concurrent requests with the same Idempotency-Key', async () => {
    const key = randomUUID();
    const payload = {
      ...STOREFRONT_CUSTOMER,
      items: [{ variantId: variantB.id, unit: 'METER', quantity: 2 }],
    };

    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/orders')
        .set('Idempotency-Key', key)
        .send(payload),
      request(app.getHttpServer())
        .post('/api/orders')
        .set('Idempotency-Key', key)
        .send(payload),
    ]);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const firstOrder = first.body as OrderBody;
    const secondOrder = second.body as OrderBody;
    expect(firstOrder.id).toBe(secondOrder.id);

    expect(await stockOf(variantB.id)).toBe(8);
    expect(
      await prisma.stockMovement.count({ where: { orderId: firstOrder.id } }),
    ).toBe(1);
    expect(
      await prisma.auditLog.count({
        where: { entityType: 'Order', entityId: firstOrder.id },
      }),
    ).toBe(1);
  });

  it('requires auth for admin endpoints and enforces RBAC', async () => {
    await request(app.getHttpServer()).get('/api/admin/orders').expect(401);
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: staffEmail, password: 'salah-password' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', 'http://evil.example')
      .send({ email: staffEmail, password: staffPassword })
      .expect(403);

    staffAgent = request.agent(app.getHttpServer());
    const staffLogin = await staffAgent
      .post('/api/auth/login')
      .send({ email: staffEmail, password: staffPassword })
      .expect(200);
    expect(String(staffLogin.headers['set-cookie'])).toContain(
      'kainflow_session=',
    );
    expect(String(staffLogin.headers['set-cookie'])).toContain('HttpOnly');
    staffUser = (staffLogin.body as { user: UserBody }).user;
    expect(staffUser.role).toBe('STAFF');

    adminAgent = request.agent(app.getHttpServer());
    const adminLogin = await adminAgent
      .post('/api/auth/login')
      .send({ email: adminEmail, password: adminPassword })
      .expect(200);
    adminUser = (adminLogin.body as { user: UserBody }).user;
    expect(adminUser.role).toBe('ADMIN');

    const me = await staffAgent.get('/api/auth/me').expect(200);
    expect((me.body as { user: UserBody }).user).toMatchObject({
      id: staffUser.id,
      role: 'STAFF',
    });

    await staffAgent.get('/api/admin/orders').expect(200);
    await staffAgent.get('/api/admin/audit-logs').expect(403);
    await adminAgent.get('/api/admin/audit-logs').expect(200);
  });

  it('serves dashboard summary, variants list, and movement history', async () => {
    const summary = await staffAgent
      .get('/api/admin/dashboard/summary')
      .expect(200);
    const summaryBody = summary.body as {
      stock: { totalVariants: number; lowStockVariants: unknown[] };
      orders: {
        total: number;
        byStatus: Record<string, number>;
        recent: unknown[];
      };
      jobs: { total: number; failed: number };
    };
    expect(summaryBody.stock.totalVariants).toBeGreaterThan(0);
    expect(summaryBody.stock.lowStockVariants.length).toBeLessThanOrEqual(8);
    expect(summaryBody.orders.byStatus).toEqual(
      expect.objectContaining({
        PENDING: expect.any(Number),
        CONFIRMED: expect.any(Number),
        READY: expect.any(Number),
        COMPLETED: expect.any(Number),
        CANCELLED: expect.any(Number),
      }),
    );
    expect(summaryBody.jobs).toEqual(
      expect.objectContaining({
        total: expect.any(Number),
        failed: expect.any(Number),
      }),
    );

    const list = await staffAgent
      .get('/api/admin/variants')
      .query({ search: variantA.sku })
      .expect(200);
    const listBody = list.body as {
      items: Array<{ id: string; sku: string; fabricName: string }>;
      meta: { total: number };
    };
    expect(listBody.meta.total).toBeGreaterThanOrEqual(1);
    expect(listBody.items[0]).toMatchObject({
      id: variantA.id,
      sku: variantA.sku,
    });

    const movements = await staffAgent
      .get(`/api/admin/variants/${variantA.id}/movements`)
      .expect(200);
    const movementBody = movements.body as {
      variant: { id: string; stockMeters: number; stockStatus: string };
      items: Array<{
        type: string;
        deltaMeters: number;
        balanceAfter: number;
        orderCode: string | null;
      }>;
      meta: { total: number };
    };
    expect(movementBody.variant.id).toBe(variantA.id);
    expect(movementBody.variant.stockMeters).toBe(17);
    expect(movementBody.variant.stockStatus).toBe('LOW');
    expect(movementBody.items.length).toBeGreaterThanOrEqual(2);
    expect(movementBody.items.some((item) => item.type === 'ORDER_RESERVE')).toBe(
      true,
    );
    expect(
      movementBody.items.some((item) => item.orderCode?.startsWith('KF-')),
    ).toBe(true);

    await staffAgent
      .get(`/api/admin/variants/${randomUUID()}/movements`)
      .expect(404);
  });

  let posOrder: OrderBody;

  it('allows staff to create a POS order attributed to the actor', async () => {
    const res = await staffAgent
      .post('/api/admin/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        customerName: 'Walk-in',
        customerPhone: '081200001111',
        items: [{ variantId: variantD.id, unit: 'ROLL', quantity: 1 }],
      })
      .expect(201);

    posOrder = res.body as OrderBody;
    expect(posOrder).toMatchObject({
      channel: 'POS',
      status: 'PENDING',
      paymentStatus: 'UNPAID',
      totalAmount: 180000,
      createdById: staffUser.id,
      createdBy: {
        id: staffUser.id,
        email: staffUser.email,
      },
    });
    expect(await stockOf(variantD.id)).toBe(80);

    const audits = await prisma.auditLog.findMany({
      where: { entityType: 'Order', entityId: posOrder.id },
    });
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      action: 'ORDER_CREATED',
      actorId: staffUser.id,
    });
  });

  it('validates status transitions and order detail', async () => {
    await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/status`)
      .send({ status: 'READY' })
      .expect(409);
    await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/status`)
      .send({ status: 'COMPLETED' })
      .expect(409);
    await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/status`)
      .send({ status: 'BATAL' })
      .expect(400);

    const confirmed = await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/status`)
      .send({ status: 'CONFIRMED' })
      .expect(200);
    expect((confirmed.body as OrderBody).status).toBe('CONFIRMED');
    expect((confirmed.body as OrderBody).confirmedAt).toEqual(
      expect.any(String),
    );

    const ready = await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/status`)
      .send({ status: 'READY' })
      .expect(200);
    expect((ready.body as OrderBody).status).toBe('READY');
    expect((ready.body as OrderBody).readyAt).toEqual(expect.any(String));

    // READY orders can no longer be cancelled.
    await staffAgent
      .post(`/api/admin/orders/${posOrder.id}/cancel`)
      .expect(409);
    expect(await stockOf(variantD.id)).toBe(80);

    const completed = await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/status`)
      .send({ status: 'COMPLETED' })
      .expect(200);
    expect((completed.body as OrderBody).completedAt).toEqual(
      expect.any(String),
    );

    await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/status`)
      .send({ status: 'CONFIRMED' })
      .expect(409);

    const detail = await staffAgent
      .get(`/api/admin/orders/${posOrder.id}`)
      .expect(200);
    const detailBody = detail.body as OrderDetailBody;
    expect(detailBody.items).toHaveLength(1);
    expect(detailBody.auditLogs.map((log) => log.action)).toEqual(
      expect.arrayContaining([
        'ORDER_CREATED',
        'ORDER_STATUS_CHANGED',
      ]),
    );
    expect(detailBody.auditLogs).toHaveLength(4);

    await staffAgent.get('/api/admin/orders/bukan-uuid').expect(400);
    await staffAgent.get(`/api/admin/orders/${randomUUID()}`).expect(404);

    const filtered = await staffAgent
      .get('/api/admin/orders')
      .query({ status: 'COMPLETED', channel: 'POS', search: posOrder.code })
      .expect(200);
    const filteredBody = filtered.body as {
      items: Array<{ id: string }>;
      meta: { page: number; total: number };
    };
    expect(filteredBody.items.map((order) => order.id)).toContain(
      posOrder.id,
    );
    expect(filteredBody.meta.page).toBe(1);
  });

  it('updates payment status manually and records audit once', async () => {
    await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/payment`)
      .send({ paymentStatus: 'LUNAS' })
      .expect(400);

    const paid = await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/payment`)
      .send({ paymentStatus: 'PAID' })
      .expect(200);
    expect((paid.body as OrderBody).paymentStatus).toBe('PAID');

    await staffAgent
      .patch(`/api/admin/orders/${posOrder.id}/payment`)
      .send({ paymentStatus: 'PAID' })
      .expect(200);

    const audits = await prisma.auditLog.findMany({
      where: {
        entityType: 'Order',
        entityId: posOrder.id,
        action: 'ORDER_PAYMENT_UPDATED',
      },
    });
    expect(audits).toHaveLength(1);
  });

  it('cancels a PENDING order and restores stock with a release movement', async () => {
    const before = await stockOf(variantB.id);
    expect(before).toBe(8);

    const created = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [{ variantId: variantB.id, unit: 'METER', quantity: 3 }],
      })
      .expect(201);
    const order = created.body as OrderBody;
    expect(await stockOf(variantB.id)).toBe(5);

    const cancelled = await staffAgent
      .post(`/api/admin/orders/${order.id}/cancel`)
      .expect(200);
    const cancelledBody = cancelled.body as OrderBody;
    expect(cancelledBody.status).toBe('CANCELLED');
    expect(cancelledBody.cancelledAt).toEqual(expect.any(String));
    expect(await stockOf(variantB.id)).toBe(8);

    const movements = await prisma.stockMovement.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(movements.map((movement) => movement.type)).toEqual([
      'ORDER_RESERVE',
      'ORDER_CANCEL_RELEASE',
    ]);
    const release = movements[1];
    expect(release).toMatchObject({
      deltaMeters: 3,
      balanceAfter: 8,
      createdById: staffUser.id,
    });

    const audits = await prisma.auditLog.findMany({
      where: { entityType: 'Order', entityId: order.id },
    });
    expect(audits.map((audit) => audit.action)).toEqual(
      expect.arrayContaining(['ORDER_CREATED', 'ORDER_CANCELLED']),
    );

    await staffAgent.post(`/api/admin/orders/${order.id}/cancel`).expect(409);
    expect(await stockOf(variantB.id)).toBe(8);
  });

  it('cancels a CONFIRMED order and restores roll meters', async () => {
    const created = await staffAgent
      .post('/api/admin/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        customerName: 'Walk-in',
        customerPhone: '081200002222',
        items: [{ variantId: variantD.id, unit: 'ROLL', quantity: 1 }],
      })
      .expect(201);
    const order = created.body as OrderBody;
    expect(await stockOf(variantD.id)).toBe(60);

    await staffAgent
      .patch(`/api/admin/orders/${order.id}/status`)
      .send({ status: 'CONFIRMED' })
      .expect(200);
    const cancelled = await staffAgent
      .post(`/api/admin/orders/${order.id}/cancel`)
      .expect(200);
    expect((cancelled.body as OrderBody).status).toBe('CANCELLED');
    expect(await stockOf(variantD.id)).toBe(80);

    const release = await prisma.stockMovement.findFirstOrThrow({
      where: { orderId: order.id, type: 'ORDER_CANCEL_RELEASE' },
    });
    expect(release).toMatchObject({ deltaMeters: 20, balanceAfter: 80 });
  });

  it('uses server-side pricing and keeps order snapshots immutable', async () => {
    await prisma.fabricVariant.update({
      where: { id: variantD.id },
      data: { pricePerMeterEcer: '12500.00' },
    });

    const existing = await staffAgent
      .get(`/api/admin/orders/${posOrder.id}`)
      .expect(200);
    expect((existing.body as OrderDetailBody).items[0].unitPrice).toBe(180000);

    const created = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Idempotency-Key', randomUUID())
      .send({
        ...STOREFRONT_CUSTOMER,
        items: [{ variantId: variantD.id, unit: 'METER', quantity: 2 }],
      })
      .expect(201);
    expect((created.body as OrderBody).totalAmount).toBe(25000);
  });

  it('keeps public catalog responses free of internal fields', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/catalog/fabrics/${fabricSlug}`)
      .expect(200);
    const body = res.body as {
      slug: string;
      variants: Array<Record<string, unknown>>;
    };
    expect(body.slug).toBe(fabricSlug);
    expect(body.variants.length).toBeGreaterThan(0);
    const variant = body.variants[0];
    expect(variant).not.toHaveProperty('isActive');
    expect(variant).not.toHaveProperty('stockMovements');
    expect(variant).not.toHaveProperty('fabricId');
  });

  it('logs out by clearing the session cookie', async () => {
    const logout = await staffAgent.post('/api/auth/logout').expect(200);
    expect(logout.body).toEqual({ ok: true });
    await staffAgent.get('/api/auth/me').expect(401);
    await staffAgent.get('/api/admin/orders').expect(401);
    await adminAgent.get('/api/admin/audit-logs').expect(200);
    expect(adminUser.role).toBe('ADMIN');
  });
});
