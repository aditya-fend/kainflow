import type { OrderChannel, OrderStatus, PaymentStatus } from '../generated/prisma/enums';
import type { PublicStockStatus } from '../catalog/catalog.types';
import type { StockMovementType } from '../generated/prisma/enums';

export interface AdminVariant {
  id: string;
  fabricId: string;
  fabricName: string;
  fabricSlug: string;
  fabricCategory: string;
  sku: string;
  colorName: string;
  motifName: string | null;
  stockMeters: number;
  rollsAvailable: number;
  metersPerRoll: number;
  pricePerMeterEcer: number;
  pricePerRoll: number;
  minEcerMeters: number;
  stockStatus: PublicStockStatus;
  isActive: boolean;
}

export interface AdminVariantListResponse {
  items: AdminVariant[];
  meta: {
    total: number;
  };
}

export interface StockMovementResponse {
  id: string;
  variantId: string;
  type: StockMovementType;
  deltaMeters: number;
  balanceAfter: number;
  note: string | null;
  orderId: string | null;
  orderCode: string | null;
  actor: { id: string; name: string } | null;
  createdAt: string;
}

export interface VariantMovementsResponse {
  variant: AdminVariant;
  items: StockMovementResponse[];
  meta: {
    total: number;
  };
}

export interface DashboardSummaryResponse {
  generatedAt: string;
  stock: {
    totalVariants: number;
    totalStockMeters: number;
    outOfStockVariants: number;
    lowStockCount: number;
    lowStockVariants: AdminVariant[];
  };
  orders: {
    total: number;
    byStatus: Record<OrderStatus, number>;
    recent: Array<{
      id: string;
      code: string;
      channel: OrderChannel;
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      customerName: string;
      totalAmount: number;
      createdAt: string;
    }>;
  };
  jobs: {
    total: number;
    failed: number;
    active: number;
  };
}
