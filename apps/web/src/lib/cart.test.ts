import { describe, expect, it } from "vitest";
import {
  cartItemKey,
  cartTotal,
  createCartItem,
  getQuantityBounds,
  validateCartItemQuantity,
  validateQuantity,
} from "./cart";
import type { PublicFabric, PublicVariant } from "./types";

const variant: PublicVariant = {
  id: "variant-1",
  sku: "CC30-PUTIH",
  colorName: "Putih",
  motifName: null,
  stockMeters: 52,
  rollsAvailable: 2,
  metersPerRoll: 25,
  pricePerMeterEcer: 38000,
  pricePerRoll: 850000,
  minEcerMeters: 2,
  stockStatus: "AVAILABLE",
};

const fabric: Pick<PublicFabric, "id" | "name" | "slug"> = {
  id: "fabric-1",
  name: "Cotton Combed 30s",
  slug: "cotton-combed-30s",
};

describe("cart quantity helpers", () => {
  it("computes bounds for METER and ROLL units", () => {
    expect(getQuantityBounds(variant, "METER")).toEqual({ min: 2, max: 52 });
    expect(getQuantityBounds(variant, "ROLL")).toEqual({ min: 1, max: 2 });
  });

  it("enforces MoQ ecer, roll availability, and stock", () => {
    expect(validateQuantity(variant, "METER", 1)).toContain("Minimal");
    expect(validateQuantity(variant, "METER", 53)).toContain("Stok tersisa");
    expect(validateQuantity(variant, "ROLL", 3)).toContain("Stok tersisa 2 roll");
    expect(validateQuantity(variant, "METER", 2.5)).toContain("bilangan bulat");
    expect(validateQuantity(variant, "ROLL", 2)).toBeNull();

    const lowStock = { ...variant, stockMeters: 10 };
    expect(validateQuantity(lowStock, "ROLL", 1)).toContain("belum mencapai");
    const outOfStock = { ...variant, stockMeters: 0, stockStatus: "OUT" as const };
    expect(validateQuantity(outOfStock, "METER", 1)).toContain("habis");
  });

  it("builds cart items with clamped quantity and correct pricing", () => {
    const rollItem = createCartItem(fabric, variant, "ROLL", 5);
    expect(rollItem.key).toBe(cartItemKey("variant-1", "ROLL"));
    expect(rollItem.quantity).toBe(2);
    expect(rollItem.unitPrice).toBe(850000);
    expect(rollItem.metersPerUnit).toBe(25);

    const meterItem = createCartItem(fabric, variant, "METER", 1);
    expect(meterItem.quantity).toBe(2);
    expect(meterItem.unitPrice).toBe(38000);
    expect(cartTotal([rollItem, meterItem])).toBe(2 * 850000 + 2 * 38000);
  });

  it("validates cart item quantity against stored bounds", () => {
    const item = createCartItem(fabric, variant, "METER", 5);
    expect(validateCartItemQuantity(item, 1)).toBe("Minimal 2 meter.");
    expect(validateCartItemQuantity(item, 100)).toBe("Maksimal 52 meter.");
    expect(validateCartItemQuantity(item, 10)).toBeNull();
  });
});
