export type PublicStockStatus = 'AVAILABLE' | 'LOW' | 'OUT';

export interface PublicVariant {
  id: string;
  sku: string;
  colorName: string;
  motifName: string | null;
  pricePerMeterEcer: number;
  pricePerRoll: number;
  minEcerMeters: number;
  metersPerRoll: number;
  stockMeters: number;
  rollsAvailable: number;
  stockStatus: PublicStockStatus;
}

export interface PublicFabric {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  variants: PublicVariant[];
  variantCount: number;
  priceFrom: number;
  priceRollFrom: number;
  totalStockMeters: number;
  stockStatus: PublicStockStatus;
}

export interface FabricListResponse {
  items: PublicFabric[];
  meta: {
    total: number;
    categories: string[];
  };
}
