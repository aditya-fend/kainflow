import type { JobRunStatus } from '../generated/prisma/enums';

export interface OrderConfirmedPayload {
  orderId: string;
  code: string;
  channel: string;
  simulateFailure?: boolean;
}

export interface StockReconciliationPayload {
  triggerId: string;
  requestedBy?: string | null;
  simulateFailure?: boolean;
}

export type JobPayload = OrderConfirmedPayload | StockReconciliationPayload;

export interface OrderConfirmedResult {
  orderId: string;
  notificationId: string;
  type: typeof import('./jobs.constants').ORDER_CONFIRMED_NOTIFICATION;
  channel: string;
  deduplicated: boolean;
}

export interface ReconciliationMismatch {
  variantId: string;
  sku: string;
  fabricName: string;
  variantLabel: string;
  stockMeters: number;
  ledgerTotal: number;
  difference: number;
}

export interface StockReconciliationResult {
  checkedAt: string;
  totalVariants: number;
  okCount: number;
  mismatchCount: number;
  mismatches: ReconciliationMismatch[];
}

export type JobResult = OrderConfirmedResult | StockReconciliationResult;

export interface JobRunResponse {
  id: string;
  bullJobId: string;
  queueName: string;
  name: string;
  status: JobRunStatus;
  attemptsMade: number;
  lastError: string | null;
  payload: unknown;
  result: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface JobListResponse {
  items: JobRunResponse[];
  meta: {
    total: number;
  };
}
