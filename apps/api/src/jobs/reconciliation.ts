import type {
  ReconciliationMismatch,
  StockReconciliationResult,
} from './jobs.types';

export interface ReconciliableVariant {
  id: string;
  sku: string;
  colorName: string;
  motifName: string | null;
  stockMeters: number;
  fabric: {
    name: string;
  };
}

function formatVariantLabel(variant: {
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

export type ReconciliationSummary = Omit<StockReconciliationResult, 'checkedAt'>;

/**
 * Compares each variant's denormalized stock against the sum of its stock
 * ledger deltas. Pure function so it can be unit tested without a database.
 */
export function reconcileVariantStock(
  variants: ReconciliableVariant[],
  ledgerTotals: ReadonlyMap<string, number>,
): ReconciliationSummary {
  const mismatches: ReconciliationMismatch[] = [];

  for (const variant of variants) {
    const ledgerTotal = ledgerTotals.get(variant.id) ?? 0;
    const difference = variant.stockMeters - ledgerTotal;

    if (difference !== 0) {
      mismatches.push({
        variantId: variant.id,
        sku: variant.sku,
        fabricName: variant.fabric.name,
        variantLabel: formatVariantLabel(variant),
        stockMeters: variant.stockMeters,
        ledgerTotal,
        difference,
      });
    }
  }

  mismatches.sort((left, right) =>
    left.sku.localeCompare(right.sku, 'id-ID'),
  );

  return {
    totalVariants: variants.length,
    okCount: variants.length - mismatches.length,
    mismatchCount: mismatches.length,
    mismatches,
  };
}
