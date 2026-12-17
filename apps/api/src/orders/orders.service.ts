import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  toAuditLogResponse,
  type AuditLogResponse,
} from '../audit/audit.mapper';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { JobsService } from '../jobs/jobs.service';
import {
  OrderChannel,
  OrderStatus,
  PaymentStatus,
} from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateOrderDto } from './dto/create-order.dto';
import type { ListOrdersQueryDto } from './dto/list-orders-query.dto';
import type { TransitionTarget } from './order-transitions';
import {
  isCancellableStatus,
  isValidTransition,
} from './order-transitions';
import {
  orderInclude,
  orderSummaryInclude,
  toOrderResponse,
  toOrderSummary,
  type OrderResponse,
  type OrderSummaryResponse,
} from './order.mapper';
import {
  OrderPricingError,
  priceOrderItems,
  type PriceableVariant,
  type PricedOrder,
} from './order-pricing';

class InsufficientStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InsufficientStockError';
  }
}

const PAGE_SIZE = 10;

function normalizeIdempotencyKey(rawKey?: string | null): string | null {
  if (rawKey === undefined || rawKey === null) {
    return null;
  }
  const key = rawKey.trim();
  if (!key) {
    return null;
  }
  if (key.length > 120) {
    throw new BadRequestException('Idempotency-Key maksimal 120 karakter');
  }
  return key;
}

function uniqueConstraintTarget(error: unknown): string | null {
  if (!error || typeof error !== 'object') {
    return null;
  }
  const candidate = error as {
    code?: unknown;
    meta?: {
      target?: unknown;
      driverAdapterError?: {
        cause?: { constraint?: { fields?: unknown; index?: unknown } };
      };
    };
  };
  if (candidate.code !== 'P2002') {
    return null;
  }

  const target = candidate.meta?.target;
  if (Array.isArray(target)) {
    return target.map(String).join(',');
  }
  if (typeof target === 'string') {
    return target;
  }
  const constraint = candidate.meta?.driverAdapterError?.cause?.constraint;
  if (Array.isArray(constraint?.fields)) {
    return constraint.fields.map(String).join(',');
  }
  if (typeof constraint?.index === 'string') {
    return constraint.index;
  }
  return '';
}

function variantLabel(variant: {
  colorName: string;
  motifName: string | null;
}): string {
  const color = variant.colorName.trim();
  const motif = variant.motifName?.trim();
  if (!motif || color.toLowerCase().includes(motif.toLowerCase())) {
    return color;
  }
  return `${color} · ${motif}`;
}

export interface OrderDetailResponse extends OrderResponse {
  auditLogs: AuditLogResponse[];
}

export interface OrderListResponse {
  items: OrderSummaryResponse[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly jobs: JobsService,
  ) {}

  async createOrder(
    dto: CreateOrderDto,
    options: {
      channel: OrderChannel;
      actor?: AuthUser;
      idempotencyKey?: string | null;
    },
  ): Promise<OrderResponse> {
    const idempotencyKey = normalizeIdempotencyKey(options.idempotencyKey);

    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { idempotencyKey },
        include: orderInclude,
      });
      if (existing) {
        return toOrderResponse(existing);
      }
    }

    const customerAddress = dto.customerAddress?.trim()
      ? dto.customerAddress.trim()
      : null;
    const note = dto.note?.trim() ? dto.note.trim() : null;

    if (
      options.channel === OrderChannel.STOREFRONT &&
      (!customerAddress || customerAddress.length < 5)
    ) {
      throw new BadRequestException(
        'Alamat pengiriman wajib diisi (minimal 5 karakter) untuk order storefront',
      );
    }

    const variantIds = [...new Set(dto.items.map((item) => item.variantId))];
    const variants = await this.prisma.fabricVariant.findMany({
      where: {
        id: { in: variantIds },
        isActive: true,
        fabric: { isActive: true },
      },
      include: { fabric: { select: { name: true } } },
    });

    if (variants.length !== variantIds.length) {
      throw new BadRequestException(
        'Salah satu varian kain tidak ditemukan atau tidak aktif',
      );
    }

    const variantsById = new Map(variants.map((variant) => [variant.id, variant]));
    const priceableVariants = new Map<string, PriceableVariant>(
      variants.map((variant) => [variant.id, variant]),
    );

    let priced: PricedOrder;
    try {
      priced = priceOrderItems(dto.items, priceableVariants);
    } catch (error) {
      if (error instanceof OrderPricingError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = await this.nextOrderCode();

      try {
        const created = await this.prisma.$transaction(async (tx) => {
          for (const [variantId, neededMeters] of priced.metersByVariant) {
            const updated = await tx.fabricVariant.updateMany({
              where: {
                id: variantId,
                isActive: true,
                stockMeters: { gte: neededMeters },
              },
              data: { stockMeters: { decrement: neededMeters } },
            });

            if (updated.count !== 1) {
              const variant = variantsById.get(variantId);
              const label = variant
                ? `${variant.fabric.name} — ${variantLabel(variant)} (${variant.sku})`
                : variantId;
              throw new InsufficientStockError(
                `Stok tidak mencukupi untuk ${label}`,
              );
            }
          }

          const balances = await tx.fabricVariant.findMany({
            where: { id: { in: [...priced.metersByVariant.keys()] } },
            select: { id: true, stockMeters: true },
          });
          const balanceById = new Map(
            balances.map((row) => [row.id, row.stockMeters]),
          );

          const order = await tx.order.create({
            data: {
              code,
              channel: options.channel,
              idempotencyKey,
              customerName: dto.customerName,
              customerPhone: dto.customerPhone,
              customerAddress,
              note,
              totalAmount: priced.total,
              createdById: options.actor?.id ?? null,
              items: {
                create: priced.items.map((item) => {
                  const variant = variantsById.get(item.variantId);
                  if (!variant) {
                    throw new BadRequestException('Varian tidak ditemukan');
                  }
                  return {
                    variantId: variant.id,
                    snapshotName: variant.fabric.name,
                    snapshotSku: variant.sku,
                    snapshotVariantLabel: variantLabel(variant),
                    unit: item.unit,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                    metersPerUnitSnapshot: item.metersPerUnit,
                    lineTotal: item.lineTotal,
                  };
                }),
              },
            },
            include: orderInclude,
          });

          await tx.stockMovement.createMany({
            data: [...priced.metersByVariant.entries()].map(
              ([variantId, neededMeters]) => ({
                variantId,
                orderId: order.id,
                type: 'ORDER_RESERVE' as const,
                deltaMeters: -neededMeters,
                balanceAfter: balanceById.get(variantId) ?? 0,
                note: `Reservasi order ${code}`,
                createdById: options.actor?.id ?? null,
              }),
            ),
          });

          await this.audit.record(
            {
              actorId: options.actor?.id ?? null,
              action: 'ORDER_CREATED',
              entityType: 'Order',
              entityId: order.id,
              metadata: {
                code,
                channel: options.channel,
                totalAmount: Number(priced.total),
                itemCount: priced.items.length,
                idempotencyKey,
              },
            },
            tx,
          );

          return order;
        });

        await this.jobs.enqueueOrderConfirmed({
          id: created.id,
          code: created.code,
          channel: created.channel,
        });

        return toOrderResponse(created);
      } catch (error) {
        if (error instanceof InsufficientStockError) {
          throw new ConflictException(error.message);
        }

        const target = uniqueConstraintTarget(error);
        if (target !== null) {
          if (
            idempotencyKey &&
            (target.toLowerCase().includes('idempotency') ||
              target.toLowerCase().includes('code'))
          ) {
            const existing = await this.prisma.order.findUnique({
              where: { idempotencyKey },
              include: orderInclude,
            });
            if (existing) {
              return toOrderResponse(existing);
            }
          }
          if (target.toLowerCase().includes('code')) {
            continue;
          }
        }

        throw error;
      }
    }

    throw new ConflictException(
      'Gagal membuat kode order unik, silakan coba lagi',
    );
  }

  async listOrders(query: ListOrdersQueryDto): Promise<OrderListResponse> {
    const page = query.page ?? 1;
    const search = query.search?.trim();

    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.channel ? { channel: query.channel } : {}),
      ...(search
        ? {
            OR: [
              { code: { contains: search, mode: 'insensitive' as const } },
              {
                customerName: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
              {
                customerPhone: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    const [total, orders] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: orderSummaryInclude,
      }),
    ]);

    return {
      items: orders.map(toOrderSummary),
      meta: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE),
      },
    };
  }

  async getOrderDetail(id: string): Promise<OrderDetailResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundException('Order tidak ditemukan');
    }

    const logs = await this.prisma.auditLog.findMany({
      where: { entityType: 'Order', entityId: id },
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { id: true, name: true, email: true } } },
    });

    return {
      ...toOrderResponse(order),
      auditLogs: logs.map(toAuditLogResponse),
    };
  }

  async transitionStatus(
    orderId: string,
    target: TransitionTarget,
    actor: AuthUser,
  ): Promise<OrderResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException('Order tidak ditemukan');
    }

    if (!isValidTransition(order.status, target)) {
      throw new ConflictException(
        `Transisi status ${order.status} → ${target} tidak diizinkan`,
      );
    }

    const now = new Date();
    const timestampData =
      target === OrderStatus.CONFIRMED
        ? { confirmedAt: now }
        : target === OrderStatus.READY
          ? { readyAt: now }
          : { completedAt: now };

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: { status: target, ...timestampData },
      });
      if (result.count !== 1) {
        throw new ConflictException(
          'Status order sudah berubah, muat ulang data',
        );
      }

      await this.audit.record(
        {
          actorId: actor.id,
          action: 'ORDER_STATUS_CHANGED',
          entityType: 'Order',
          entityId: orderId,
          metadata: { code: order.code, from: order.status, to: target },
        },
        tx,
      );

      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
      });
    });

    return toOrderResponse(updated);
  }

  async updatePaymentStatus(
    orderId: string,
    paymentStatus: PaymentStatus,
    actor: AuthUser,
  ): Promise<OrderResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });
    if (!order) {
      throw new NotFoundException('Order tidak ditemukan');
    }

    if (order.paymentStatus === paymentStatus) {
      return toOrderResponse(order);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.order.update({
        where: { id: orderId },
        data: { paymentStatus },
        include: orderInclude,
      });

      await this.audit.record(
        {
          actorId: actor.id,
          action: 'ORDER_PAYMENT_UPDATED',
          entityType: 'Order',
          entityId: orderId,
          metadata: {
            code: order.code,
            from: order.paymentStatus,
            to: paymentStatus,
          },
        },
        tx,
      );

      return result;
    });

    return toOrderResponse(updated);
  }

  async cancelOrder(
    orderId: string,
    actor: AuthUser,
  ): Promise<OrderResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Order tidak ditemukan');
    }

    if (!isCancellableStatus(order.status)) {
      throw new ConflictException(
        `Order berstatus ${order.status} tidak dapat dibatalkan`,
      );
    }

    const restoredByVariant = new Map<string, number>();
    for (const item of order.items) {
      const meters = item.quantity * item.metersPerUnitSnapshot;
      restoredByVariant.set(
        item.variantId,
        (restoredByVariant.get(item.variantId) ?? 0) + meters,
      );
    }

    const cancelled = await this.prisma.$transaction(async (tx) => {
      const result = await tx.order.updateMany({
        where: {
          id: orderId,
          status: { in: [OrderStatus.PENDING, OrderStatus.CONFIRMED] },
        },
        data: { status: OrderStatus.CANCELLED, cancelledAt: new Date() },
      });
      if (result.count !== 1) {
        throw new ConflictException(
          'Status order sudah berubah, muat ulang data',
        );
      }

      for (const [variantId, meters] of restoredByVariant) {
        const variant = await tx.fabricVariant.update({
          where: { id: variantId },
          data: { stockMeters: { increment: meters } },
          select: { stockMeters: true },
        });

        await tx.stockMovement.create({
          data: {
            variantId,
            orderId,
            type: 'ORDER_CANCEL_RELEASE',
            deltaMeters: meters,
            balanceAfter: variant.stockMeters,
            note: `Pembatalan order ${order.code}`,
            createdById: actor.id,
          },
        });
      }

      await this.audit.record(
        {
          actorId: actor.id,
          action: 'ORDER_CANCELLED',
          entityType: 'Order',
          entityId: orderId,
          metadata: {
            code: order.code,
            restoredMeters: Object.fromEntries(restoredByVariant),
          },
        },
        tx,
      );

      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
      });
    });

    return toOrderResponse(cancelled);
  }

  private async nextOrderCode(): Promise<string> {
    const stamp = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .format(new Date())
      .replaceAll('-', '');
    const prefix = `KF-${stamp}-`;

    const latest = await this.prisma.order.findFirst({
      where: { code: { startsWith: prefix } },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    const parsed = latest
      ? Number.parseInt(latest.code.slice(prefix.length), 10)
      : 0;
    const next = Number.isFinite(parsed) ? parsed + 1 : 1;

    return `${prefix}${String(next).padStart(4, '0')}`;
  }
}
