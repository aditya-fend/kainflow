import { OrderPricingError, priceOrderItems } from './order-pricing';
import type { PriceableVariant } from './order-pricing';

const variant: PriceableVariant = {
  id: 'variant-1',
  sku: 'CC30-PUTIH',
  metersPerRoll: 20,
  minEcerMeters: 2,
  pricePerMeterEcer: '30000.00',
  pricePerRoll: '550000.00',
};

function variantsMap(...items: PriceableVariant[]) {
  return new Map(items.map((item) => [item.id, item]));
}

describe('priceOrderItems', () => {
  it('menghitung harga ecer sesuai kuantitas meter', () => {
    const priced = priceOrderItems(
      [{ variantId: 'variant-1', unit: 'METER', quantity: 3 }],
      variantsMap(variant),
    );

    expect(priced.items).toHaveLength(1);
    expect(priced.items[0]).toMatchObject({
      unit: 'METER',
      quantity: 3,
      unitPrice: '30000.00',
      lineTotal: '90000.00',
      metersPerUnit: 1,
      totalMeters: 3,
    });
    expect(priced.total).toBe('90000.00');
    expect(priced.metersByVariant.get('variant-1')).toBe(3);
  });

  it('menolak ecer di bawah MoQ', () => {
    expect(() =>
      priceOrderItems(
        [{ variantId: 'variant-1', unit: 'METER', quantity: 1 }],
        variantsMap(variant),
      ),
    ).toThrow(OrderPricingError);
  });

  it('menghitung harga roll dan kebutuhan meter', () => {
    const priced = priceOrderItems(
      [{ variantId: 'variant-1', unit: 'ROLL', quantity: 2 }],
      variantsMap(variant),
    );

    expect(priced.items[0]).toMatchObject({
      unit: 'ROLL',
      unitPrice: '550000.00',
      lineTotal: '1100000.00',
      metersPerUnit: 20,
      totalMeters: 40,
    });
    expect(priced.metersByVariant.get('variant-1')).toBe(40);
    expect(priced.total).toBe('1100000.00');
  });

  it('mengagregasi kebutuhan meter varian yang sama lintas baris', () => {
    const priced = priceOrderItems(
      [
        { variantId: 'variant-1', unit: 'METER', quantity: 10 },
        { variantId: 'variant-1', unit: 'ROLL', quantity: 1 },
      ],
      variantsMap(variant),
    );

    expect(priced.items).toHaveLength(2);
    expect(priced.metersByVariant.get('variant-1')).toBe(30);
    expect(priced.total).toBe('850000.00');
  });

  it('mencampur beberapa varian dalam satu order', () => {
    const other: PriceableVariant = {
      ...variant,
      id: 'variant-2',
      sku: 'CC30-HITAM',
      pricePerMeterEcer: '32000.00',
    };
    const priced = priceOrderItems(
      [
        { variantId: 'variant-1', unit: 'ROLL', quantity: 1 },
        { variantId: 'variant-2', unit: 'METER', quantity: 5 },
      ],
      variantsMap(variant, other),
    );

    expect(priced.metersByVariant.get('variant-1')).toBe(20);
    expect(priced.metersByVariant.get('variant-2')).toBe(5);
    expect(priced.total).toBe('710000.00');
  });

  it('menolak varian tidak dikenal dan kuantitas tidak valid', () => {
    expect(() =>
      priceOrderItems(
        [{ variantId: 'tidak-ada', unit: 'METER', quantity: 1 }],
        variantsMap(variant),
      ),
    ).toThrow('Varian kain tidak ditemukan');

    expect(() =>
      priceOrderItems(
        [{ variantId: 'variant-1', unit: 'METER', quantity: 0 }],
        variantsMap(variant),
      ),
    ).toThrow('Jumlah item harus bilangan bulat positif');

    expect(() => priceOrderItems([], variantsMap(variant))).toThrow(
      'Order minimal berisi satu item',
    );
  });
});
