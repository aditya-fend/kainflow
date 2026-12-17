export type StockStatus = "AVAILABLE" | "LOW" | "OUT";
export type OrderUnit = "METER" | "ROLL";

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
  stockStatus: StockStatus;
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
  stockStatus: StockStatus;
}

export interface FabricListResponse {
  items: PublicFabric[];
  meta: {
    total: number;
    categories: string[];
  };
}

/* ---------- Orders ---------- */

export type OrderChannel = "STOREFRONT" | "POS";
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";
export type PaymentStatus = "UNPAID" | "PAID";
export type Role = "ADMIN" | "STAFF";

export interface OrderActor {
  id: string;
  name: string;
  email: string;
}

export interface OrderItem {
  id: string;
  variantId: string;
  snapshotName: string;
  snapshotSku: string;
  snapshotVariantLabel: string;
  unit: OrderUnit;
  quantity: number;
  unitPrice: number;
  metersPerUnitSnapshot: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  code: string;
  channel: OrderChannel;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customerName: string;
  customerPhone: string;
  customerAddress: string | null;
  note: string | null;
  totalAmount: number;
  createdById: string | null;
  createdBy: OrderActor | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  items: OrderItem[];
}

export interface OrderSummary {
  id: string;
  code: string;
  channel: OrderChannel;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  itemCount: number;
  createdBy: OrderActor | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderListResponse {
  items: OrderSummary[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: { id: string; name: string; email: string } | null;
  metadata: unknown;
  createdAt: string;
}

export interface OrderDetail extends Order {
  auditLogs: AuditLogEntry[];
}

export interface CreateOrderPayload {
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  note?: string;
  items: Array<{
    variantId: string;
    unit: OrderUnit;
    quantity: number;
  }>;
}

/* ---------- Auth ---------- */

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

/* ---------- Admin ---------- */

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
  stockStatus: StockStatus;
  isActive: boolean;
}

export interface AdminVariantListResponse {
  items: AdminVariant[];
  meta: { total: number };
}

export type StockMovementType =
  | "INITIAL"
  | "ORDER_RESERVE"
  | "ORDER_CANCEL_RELEASE"
  | "MANUAL_ADJUSTMENT";

export interface StockMovement {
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
  items: StockMovement[];
  meta: { total: number };
}

export interface DashboardSummary {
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

export interface AuditLogListResponse {
  items: AuditLogEntry[];
}


/* ---------- Admin jobs ---------- */

export type JobRunStatus = "QUEUED" | "ACTIVE" | "COMPLETED" | "FAILED";

export type JobName = "order-confirmed" | "stock-reconciliation";

export interface ReconciliationMismatch {
  variantId: string;
  sku: string;
  fabricName: string;
  variantLabel: string;
  stockMeters: number;
  ledgerTotal: number;
  difference: number;
}

export interface JobRun {
  id: string;
  bullJobId: string;
  queueName: string;
  name: JobName | string;
  status: JobRunStatus;
  attemptsMade: number;
  lastError: string | null;
  payload: unknown;
  result: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface JobListResponse {
  items: JobRun[];
  meta: { total: number };
}
