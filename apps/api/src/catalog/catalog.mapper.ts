import type { Prisma } from '../generated/prisma/client';
import type {
  PublicFabric,
  PublicStockStatus,
  PublicVariant,
} from './catalog.types';

export type FabricWithVariants = Prisma.FabricGetPayload<{
  include: { variants: true };
}>;

function stockStatusFor(stockMeters: number, metersPerRoll: number): PublicStockStatus {
  if (stockMeters <= 0) {
    return 'OUT';
  }
  if (stockMeters < metersPerRoll) {
    return 'LOW';
  }
  return 'AVAILABLE';
}

export function toPublicVariant(
  variant: FabricWithVariants['variants'][number],
): PublicVariant {
  const stockMeters = variant.stockMeters;
  const metersPerRoll = variant.metersPerRoll;

  return {
    id: variant.id,
    sku: variant.sku,
    colorName: variant.colorName,
    motifName: variant.motifName,
    pricePerMeterEcer: variant.pricePerMeterEcer.toNumber(),
    pricePerRoll: variant.pricePerRoll.toNumber(),
    minEcerMeters: variant.minEcerMeters,
    metersPerRoll,
    stockMeters,
    rollsAvailable: Math.floor(stockMeters / metersPerRoll),
    stockStatus: stockStatusFor(stockMeters, metersPerRoll),
  };
}

export function toPublicFabric(fabric: FabricWithVariants): PublicFabric {
  const variants = fabric.variants.map(toPublicVariant);
  const totalStockMeters = variants.reduce(
    (total, variant) => total + variant.stockMeters,
    0,
  );
  const lowestMetersPerRoll = variants.reduce(
    (min, variant) => Math.min(min, variant.metersPerRoll),
    Number.POSITIVE_INFINITY,
  );

  return {
    id: fabric.id,
    name: fabric.name,
    slug: fabric.slug,
    description: fabric.description,
    category: fabric.category,
    variants,
    variantCount: variants.length,
    priceFrom: Math.min(
      ...variants.map((variant) => variant.pricePerMeterEcer),
    ),
    priceRollFrom: Math.min(...variants.map((variant) => variant.pricePerRoll)),
    totalStockMeters,
    stockStatus:
      variants.length === 0
        ? 'OUT'
        : stockStatusFor(totalStockMeters, lowestMetersPerRoll),
  };
}
