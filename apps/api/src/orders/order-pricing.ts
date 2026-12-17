import type { OrderUnit } from '../generated/prisma/enums';

export type PriceValue = { toString(): string } | number | string;

export interface OrderItemInput {
  variantId: string;
  unit: OrderUnit;
  quantity: number;
}

export interface PriceableVariant {
  id: string;
  sku: string;
  metersPerRoll: number;
  minEcerMeters: number;
  pricePerMeterEcer: PriceValue;
  pricePerRoll: PriceValue;
}

export class OrderPricingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderPricingError';
  }
}

export interface PricedOrderItem {
  variantId: string;
  unit: OrderUnit;
  quantity: number;
  unitPrice: string;
  unitPriceCents: number;
  lineTotal: string;
  lineTotalCents: number;
  metersPerUnit: number;
  totalMeters: number;
}

export interface PricedOrder {
  items: PricedOrderItem[];
  metersByVariant: Map<string, number>;
  totalCents: number;
  total: string;
}

export function toCents(value: PriceValue): number {
  const numeric = Number(value.toString());
  if (!Number.isFinite(numeric) || numeric < 0) {
    throw new OrderPricingError('Harga varian tidak valid');
  }
  return Math.round(numeric * 100);
}

export function formatCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function metersForItem(
  variant: Pick<PriceableVariant, 'metersPerRoll'>,
  unit: OrderUnit,
  quantity: number,
): number {
  return unit === 'ROLL' ? quantity * variant.metersPerRoll : quantity;
}

/**
 * Validates MoQ/quantity rules and calculates line/total prices on the server.
 * Stock availability is enforced separately with a conditional DB update.
 */
export function priceOrderItems(
  items: OrderItemInput[],
  variantsById: Map<string, PriceableVariant>,
): PricedOrder {
  if (items.length === 0) {
    throw new OrderPricingError('Order minimal berisi satu item');
  }

  const metersByVariant = new Map<string, number>();
  const pricedItems: PricedOrderItem[] = [];

  for (const item of items) {
    const variant = variantsById.get(item.variantId);
    if (!variant) {
      throw new OrderPricingError('Varian kain tidak ditemukan atau tidak aktif');
    }

    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new OrderPricingError('Jumlah item harus bilangan bulat positif');
    }

    if (item.unit === 'METER' && item.quantity < variant.minEcerMeters) {
      throw new OrderPricingError(
        `MoQ ecer untuk ${variant.sku} adalah ${variant.minEcerMeters} meter`,
      );
    }

    if (variant.metersPerRoll <= 0) {
      throw new OrderPricingError(`Isi roll untuk ${variant.sku} tidak valid`);
    }

    const unitPriceCents = toCents(
      item.unit === 'ROLL'
        ? variant.pricePerRoll
        : variant.pricePerMeterEcer,
    );
    const lineTotalCents = unitPriceCents * item.quantity;
    const metersPerUnit =
      item.unit === 'ROLL' ? variant.metersPerRoll : 1;
    const totalMeters = metersPerUnit * item.quantity;

    metersByVariant.set(
      item.variantId,
      (metersByVariant.get(item.variantId) ?? 0) + totalMeters,
    );

    pricedItems.push({
      variantId: item.variantId,
      unit: item.unit,
      quantity: item.quantity,
      unitPrice: formatCents(unitPriceCents),
      unitPriceCents,
      lineTotal: formatCents(lineTotalCents),
      lineTotalCents,
      metersPerUnit,
      totalMeters,
    });
  }

  const totalCents = pricedItems.reduce(
    (total, item) => total + item.lineTotalCents,
    0,
  );

  return {
    items: pricedItems,
    metersByVariant,
    totalCents,
    total: formatCents(totalCents),
  };
}
