import type {
  Order,
  OrderStatus,
  PaymentStatus,
} from "./types";

const LAST_ORDER_STORAGE_KEY = "kainflow.lastOrder.v1";

export interface LastOrderSnapshot {
  id: string;
  code: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  customerName: string;
  createdAt: string;
  itemCount: number;
}

// Cached so useSyncExternalStore receives a stable snapshot reference between
// reads. It is invalidated when sessionStorage changes.
let cachedRaw: string | null | undefined;
let cachedSnapshot: LastOrderSnapshot | null = null;

export function saveLastOrder(order: Order): void {
  const snapshot: LastOrderSnapshot = {
    id: order.id,
    code: order.code,
    status: order.status,
    paymentStatus: order.paymentStatus,
    totalAmount: order.totalAmount,
    customerName: order.customerName,
    createdAt: order.createdAt,
    itemCount: order.items.length,
  };

  try {
    const raw = JSON.stringify(snapshot);
    window.sessionStorage.setItem(LAST_ORDER_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedSnapshot = snapshot;
  } catch {
    // Session storage may be unavailable; the success page shows a fallback.
  }
}

export function readLastOrder(): LastOrderSnapshot | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_ORDER_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    if (!raw) {
      cachedRaw = null;
      cachedSnapshot = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<LastOrderSnapshot>;
    if (
      typeof parsed.id !== "string" ||
      typeof parsed.code !== "string" ||
      typeof parsed.status !== "string" ||
      typeof parsed.paymentStatus !== "string" ||
      typeof parsed.totalAmount !== "number" ||
      typeof parsed.customerName !== "string" ||
      typeof parsed.createdAt !== "string" ||
      typeof parsed.itemCount !== "number"
    ) {
      cachedRaw = raw;
      cachedSnapshot = null;
      return null;
    }
    cachedRaw = raw;
    cachedSnapshot = parsed as LastOrderSnapshot;
    return cachedSnapshot;
  } catch {
    return null;
  }
}

export function subscribeLastOrder(): () => void {
  return () => {};
}

export function getLastOrderServerSnapshot(): undefined {
  return undefined;
}
