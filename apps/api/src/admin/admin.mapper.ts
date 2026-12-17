import type { Prisma } from '../generated/prisma/client';
import type { AdminVariant, StockMovementResponse } from './admin.types';
import type { PublicStockStatus } from '../catalog/catalog.types';

export const adminVariantInclude = {
  fabric: {
    select: { id: true, name: true, slug: true, category: true },
  },
} satisfies Prisma.FabricVariantInclude;

export type AdminVariantRecord = Prisma.FabricVariantGetPayload<{
  include: typeof adminVariantInclude;
}>;

export const adminMovementInclude = {
  order: { select: { code: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.StockMovementInclude;

export type AdminMovementRecord = Prisma.StockMovementGetPayload<{
  include: typeof adminMovementInclude;
}>;

export function stockStatusFor(
  stockMeters: number,
  metersPerRoll: number,
): PublicStockStatus {
  if (stockMeters <= 0) {
    return 'OUT';
  }
  if (stockMeters < metersPerRoll) {
    return 'LOW';
  }
  return 'AVAILABLE';
}

export function toAdminVariant(variant: AdminVariantRecord): AdminVariant {
  return {
    id: variant.id,
    fabricId: variant.fabricId,
    fabricName: variant.fabric.name,
    fabricSlug: variant.fabric.slug,
    fabricCategory: variant.fabric.category,
    sku: variant.sku,
    colorName: variant.colorName,
    motifName: variant.motifName,
    stockMeters: variant.stockMeters,
    rollsAvailable: Math.floor(variant.stockMeters / variant.metersPerRoll),
    metersPerRoll: variant.metersPerRoll,
    pricePerMeterEcer: variant.pricePerMeterEcer.toNumber(),
    pricePerRoll: variant.pricePerRoll.toNumber(),
    minEcerMeters: variant.minEcerMeters,
    stockStatus: stockStatusFor(variant.stockMeters, variant.metersPerRoll),
    isActive: variant.isActive,
  };
}

export function toStockMovement(
  movement: AdminMovementRecord,
): StockMovementResponse {
  return {
    id: movement.id,
    variantId: movement.variantId,
    type: movement.type,
    deltaMeters: movement.deltaMeters,
    balanceAfter: movement.balanceAfter,
    note: movement.note,
    orderId: movement.orderId,
    orderCode: movement.order?.code ?? null,
    actor: movement.createdBy
      ? { id: movement.createdBy.id, name: movement.createdBy.name }
      : null,
    createdAt: movement.createdAt.toISOString(),
  };
}
