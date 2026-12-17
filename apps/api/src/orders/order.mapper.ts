import type { Prisma } from '../generated/prisma/client';
import type {
  OrderChannel,
  OrderStatus,
  PaymentStatus,
} from '../generated/prisma/client';
import type { OrderUnit } from '../generated/prisma/enums';

export const orderInclude = {
  items: { orderBy: { snapshotSku: 'asc' } },
  createdBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.OrderInclude;

export const orderSummaryInclude = {
  items: { select: { id: true } },
  createdBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;

export type OrderSummaryRecord = Prisma.OrderGetPayload<{
  include: typeof orderSummaryInclude;
}>;

export interface OrderActor {
  id: string;
  name: string;
  email: string;
}

export interface OrderItemResponse {
  id: string;
  variantId: string;
  snapshotName: string;
  snapshotSku: string;
  snapshotVariantLabel: string;
  unit: OrderUnit;
  quantity: number;
  unitPrice: number;
  metersPerUnitSnapshot: number;
  lineTotal: number;
}

export interface OrderResponse {
  id: string;
  code: string;
  channel: OrderChannel;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customerName: string;
  customerPhone: string;
  customerAddress: string | null;
  note: string | null;
  totalAmount: number;
  createdById: string | null;
  createdBy: OrderActor | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  items: OrderItemResponse[];
}

export interface OrderSummaryResponse {
  id: string;
  code: string;
  channel: OrderChannel;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  itemCount: number;
  createdBy: OrderActor | null;
  createdAt: string;
  updatedAt: string;
}

function amountToNumber(value: { toString(): string }): number {
  return Number(value.toString());
}

function iso(value: Date): string {
  return value.toISOString();
}

function isoOrNull(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export function toOrderResponse(order: OrderWithRelations): OrderResponse {
  return {
    id: order.id,
    code: order.code,
    channel: order.channel,
    status: order.status,
    paymentStatus: order.paymentStatus,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerAddress: order.customerAddress,
    note: order.note,
    totalAmount: amountToNumber(order.totalAmount),
    createdById: order.createdById,
    createdBy: order.createdBy,
    createdAt: iso(order.createdAt),
    updatedAt: iso(order.updatedAt),
    confirmedAt: isoOrNull(order.confirmedAt),
    readyAt: isoOrNull(order.readyAt),
    completedAt: isoOrNull(order.completedAt),
    cancelledAt: isoOrNull(order.cancelledAt),
    items: order.items.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      snapshotName: item.snapshotName,
      snapshotSku: item.snapshotSku,
      snapshotVariantLabel: item.snapshotVariantLabel,
      unit: item.unit,
      quantity: item.quantity,
      unitPrice: amountToNumber(item.unitPrice),
      metersPerUnitSnapshot: item.metersPerUnitSnapshot,
      lineTotal: amountToNumber(item.lineTotal),
    })),
  };
}

export function toOrderSummary(order: OrderSummaryRecord): OrderSummaryResponse {
  return {
    id: order.id,
    code: order.code,
    channel: order.channel,
    status: order.status,
    paymentStatus: order.paymentStatus,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    totalAmount: amountToNumber(order.totalAmount),
    itemCount: order.items.length,
    createdBy: order.createdBy,
    createdAt: iso(order.createdAt),
    updatedAt: iso(order.updatedAt),
  };
}

