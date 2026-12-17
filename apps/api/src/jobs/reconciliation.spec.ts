import { reconcileVariantStock, type ReconciliableVariant } from './reconciliation';

const baseVariants: ReconciliableVariant[] = [
  {
    id: 'variant-b',
    sku: 'SKU-B',
    colorName: 'Biru',
    motifName: null,
    stockMeters: 10,
    fabric: { name: 'Kain B' },
  },
  {
    id: 'variant-a',
    sku: 'SKU-A',
    colorName: 'Merah',
    motifName: 'Kotak',
    stockMeters: 25,
    fabric: { name: 'Kain A' },
  },
];

describe('reconcileVariantStock', () => {
  it('reports every variant as matching when ledger equals stock', () => {
    const ledger = new Map([
      ['variant-a', 25],
      ['variant-b', 10],
    ]);

    const summary = reconcileVariantStock(baseVariants, ledger);

    expect(summary).toEqual({
      totalVariants: 2,
      okCount: 2,
      mismatchCount: 0,
      mismatches: [],
    });
  });

  it('records mismatches sorted by SKU with label and difference', () => {
    const ledger = new Map([
      ['variant-a', 20],
      ['variant-b', 10],
    ]);

    const summary = reconcileVariantStock(baseVariants, ledger);

    expect(summary.okCount).toBe(1);
    expect(summary.mismatchCount).toBe(1);
    expect(summary.mismatches).toEqual([
      {
        variantId: 'variant-a',
        sku: 'SKU-A',
        fabricName: 'Kain A',
        variantLabel: 'Merah · Kotak',
        stockMeters: 25,
        ledgerTotal: 20,
        difference: 5,
      },
    ]);
  });

  it('treats variants without movements as ledger total 0', () => {
    const summary = reconcileVariantStock(baseVariants, new Map());

    expect(summary.mismatchCount).toBe(2);
    expect(summary.mismatches.map((item) => item.ledgerTotal)).toEqual([0, 0]);
    expect(summary.mismatches.map((item) => item.sku)).toEqual([
      'SKU-A',
      'SKU-B',
    ]);
  });

  it('avoids duplicating motif when color already includes it', () => {
    const variant: ReconciliableVariant = {
      id: 'variant-c',
      sku: 'SKU-C',
      colorName: 'Haruka Kotak',
      motifName: 'Kotak',
      stockMeters: 5,
      fabric: { name: 'Kain C' },
    };

    const summary = reconcileVariantStock([variant], new Map());

    expect(summary.mismatches[0].variantLabel).toBe('Haruka Kotak');
  });
});
