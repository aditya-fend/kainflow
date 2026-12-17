import type { FabricWithVariants } from './catalog.mapper';
import { toPublicFabric, toPublicVariant } from './catalog.mapper';

// Minimal decimal-like objects: the mapper only calls `.toNumber()`.
const decimal = (value: number) =>
  ({ toNumber: () => value }) as FabricWithVariants['variants'][number]['pricePerMeterEcer'];

type Variant = FabricWithVariants['variants'][number];

function variant(overrides: Partial<Variant> = {}): Variant {
  return {
    id: 'variant-1',
    fabricId: 'fabric-1',
    sku: 'CC30-PUTIH',
    colorName: 'Putih',
    motifName: null,
    stockMeters: 50,
    metersPerRoll: 25,
    pricePerMeterEcer: decimal(38000),
    pricePerRoll: decimal(850000),
    minEcerMeters: 1,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function fabric(variants: Variant[]): FabricWithVariants {
  return {
    id: 'fabric-1',
    name: 'Cotton Combed 30s',
    slug: 'cotton-combed-30s',
    description: 'Katun halus',
    category: 'Katun',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    variants,
  };
}

describe('catalog mapper', () => {
  it('maps decimal prices to numbers and counts available rolls', () => {
    const result = toPublicVariant(variant({ stockMeters: 60, metersPerRoll: 25 }));

    expect(result.pricePerMeterEcer).toBe(38000);
    expect(result.pricePerRoll).toBe(850000);
    expect(result.rollsAvailable).toBe(2);
    expect(result.stockStatus).toBe('AVAILABLE');
  });

  it('marks variants below one full roll as LOW and zero stock as OUT', () => {
    expect(toPublicVariant(variant({ stockMeters: 8, metersPerRoll: 15 })).stockStatus).toBe('LOW');
    expect(toPublicVariant(variant({ stockMeters: 0, metersPerRoll: 15 })).stockStatus).toBe('OUT');
  });

  it('derives price-from and aggregate stock for a fabric', () => {
    const result = toPublicFabric(
      fabric([
        variant({
          id: 'a',
          sku: 'A',
          stockMeters: 40,
          pricePerMeterEcer: decimal(42000),
          pricePerRoll: decimal(960000),
        }),
        variant({
          id: 'b',
          sku: 'B',
          stockMeters: 10,
          pricePerMeterEcer: decimal(38000),
          pricePerRoll: decimal(850000),
        }),
      ]),
    );

    expect(result.variantCount).toBe(2);
    expect(result.priceFrom).toBe(38000);
    expect(result.priceRollFrom).toBe(850000);
    expect(result.totalStockMeters).toBe(50);
    expect(result.stockStatus).toBe('AVAILABLE');
  });
});
