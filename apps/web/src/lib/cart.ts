import type {
  OrderUnit,
  PublicFabric,
  PublicVariant,
} from "./types";

export interface CartItem {
  key: string;
  fabricId: string;
  fabricName: string;
  fabricSlug: string;
  variantId: string;
  variantSku: string;
  colorName: string;
  motifName: string | null;
  unit: OrderUnit;
  quantity: number;
  unitPrice: number;
  metersPerUnit: number;
  minQuantity: number;
  maxQuantity: number;
}

export function cartItemKey(variantId: string, unit: OrderUnit): string {
  return `${variantId}:${unit}`;
}

export function getQuantityBounds(
  variant: Pick<
    PublicVariant,
    "stockMeters" | "metersPerRoll" | "minEcerMeters"
  >,
  unit: OrderUnit,
): { min: number; max: number } {
  if (unit === "ROLL") {
    return {
      min: 1,
      max: Math.floor(variant.stockMeters / variant.metersPerRoll),
    };
  }
  return {
    min: variant.minEcerMeters,
    max: variant.stockMeters,
  };
}

export function validateQuantity(
  variant: Pick<
    PublicVariant,
    "stockMeters" | "metersPerRoll" | "minEcerMeters" | "stockStatus"
  >,
  unit: OrderUnit,
  quantity: number,
): string | null {
  if (variant.stockStatus === "OUT" || variant.stockMeters <= 0) {
    return "Stok varian ini sedang habis.";
  }

  const { min, max } = getQuantityBounds(variant, unit);

  if (!Number.isInteger(quantity)) {
    return unit === "METER"
      ? "Jumlah meter harus bilangan bulat."
      : "Jumlah roll harus bilangan bulat.";
  }

  if (unit === "ROLL" && max < 1) {
    return `Stok tersisa ${variant.stockMeters} m, belum mencapai satu roll penuh (${variant.metersPerRoll} m).`;
  }

  if (quantity < min) {
    return unit === "METER"
      ? `Minimal pembelian ecer ${min} meter.`
      : "Minimal pembelian 1 roll.";
  }

  if (quantity > max) {
    return unit === "METER"
      ? `Stok tersisa ${max} meter.`
      : `Stok tersisa ${max} roll.`;
  }

  return null;
}

export function createCartItem(
  fabric: Pick<PublicFabric, "id" | "name" | "slug">,
  variant: Pick<
    PublicVariant,
    | "id"
    | "sku"
    | "colorName"
    | "motifName"
    | "pricePerMeterEcer"
    | "pricePerRoll"
    | "minEcerMeters"
    | "metersPerRoll"
    | "stockMeters"
  >,
  unit: OrderUnit,
  quantity: number,
): CartItem {
  const { min, max } = getQuantityBounds(variant, unit);
  const metersPerUnit = unit === "ROLL" ? variant.metersPerRoll : 1;
  const unitPrice =
    unit === "ROLL" ? variant.pricePerRoll : variant.pricePerMeterEcer;

  return {
    key: cartItemKey(variant.id, unit),
    fabricId: fabric.id,
    fabricName: fabric.name,
    fabricSlug: fabric.slug,
    variantId: variant.id,
    variantSku: variant.sku,
    colorName: variant.colorName,
    motifName: variant.motifName,
    unit,
    quantity: Math.min(Math.max(quantity, min), max),
    unitPrice,
    metersPerUnit,
    minQuantity: min,
    maxQuantity: max,
  };
}

export function lineTotal(item: CartItem): number {
  return item.unitPrice * item.quantity;
}

export function cartTotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + lineTotal(item), 0);
}

export function cartUnitCount(items: CartItem[]): number {
  return items.length;
}

export function validateCartItemQuantity(
  item: Pick<CartItem, "unit" | "quantity" | "minQuantity" | "maxQuantity">,
  quantity: number,
): string | null {
  if (!Number.isInteger(quantity)) {
    return "Jumlah harus bilangan bulat.";
  }
  if (quantity < item.minQuantity) {
    return item.unit === "METER"
      ? `Minimal ${item.minQuantity} meter.`
      : "Minimal 1 roll.";
  }
  if (quantity > item.maxQuantity) {
    return `Maksimal ${item.maxQuantity} ${item.unit === "METER" ? "meter" : "roll"}.`;
  }
  return null;
}
