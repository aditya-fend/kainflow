import type {
  AdminVariantListResponse,
  AuditLogListResponse,
  AuthUser,
  CreateOrderPayload,
  DashboardSummary,
  FabricListResponse,
  JobListResponse,
  JobName,
  JobRun,
  JobRunStatus,
  Order,
  OrderChannel,
  OrderDetail,
  OrderListResponse,
  OrderStatus,
  PaymentStatus,
  PublicFabric,
  VariantMovementsResponse,
} from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiErrorBody {
  message?: string | string[];
  error?: string;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "same-origin",
  });

  if (!response.ok) {
    let message = `Permintaan gagal (${response.status})`;
    try {
      const body = (await response.json()) as ApiErrorBody;
      if (Array.isArray(body.message)) {
        message = body.message.join(", ");
      } else if (body.message) {
        message = body.message;
      } else if (body.error) {
        message = body.error;
      }
    } catch {
      // Response body is not JSON; keep the generic message.
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

function withQuery(
  path: string,
  params: Record<string, string | number | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    const text = String(value).trim();
    if (text) {
      search.set(key, text);
    }
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

/* ---------- Public catalog ---------- */

export interface CatalogFilters {
  search?: string;
  category?: string;
}

export function fetchCatalog(
  filters: CatalogFilters,
  signal?: AbortSignal,
): Promise<FabricListResponse> {
  return apiFetch<FabricListResponse>(
    withQuery("/api/catalog/fabrics", {
      search: filters.search,
      category: filters.category,
    }),
    { signal },
  );
}

export function fetchFabric(
  slug: string,
  signal?: AbortSignal,
): Promise<PublicFabric> {
  return apiFetch<PublicFabric>(
    `/api/catalog/fabrics/${encodeURIComponent(slug)}`,
    { signal },
  );
}

/* ---------- Storefront orders ---------- */

export function createStorefrontOrder(
  payload: CreateOrderPayload,
  idempotencyKey: string,
): Promise<Order> {
  return apiFetch<Order>("/api/orders", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(payload),
  });
}

/* ---------- Auth ---------- */

export function login(input: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logout(): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>("/api/auth/logout", { method: "POST" });
}

export function fetchMe(signal?: AbortSignal): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>("/api/auth/me", { signal });
}

/* ---------- Admin ---------- */

export function fetchDashboardSummary(
  signal?: AbortSignal,
): Promise<DashboardSummary> {
  return apiFetch<DashboardSummary>("/api/admin/dashboard/summary", {
    signal,
  });
}

export function fetchAdminVariants(
  search?: string,
  signal?: AbortSignal,
): Promise<AdminVariantListResponse> {
  return apiFetch<AdminVariantListResponse>(
    withQuery("/api/admin/variants", { search }),
    { signal },
  );
}

export function fetchVariantMovements(
  id: string,
  signal?: AbortSignal,
): Promise<VariantMovementsResponse> {
  return apiFetch<VariantMovementsResponse>(
    `/api/admin/variants/${encodeURIComponent(id)}/movements`,
    { signal },
  );
}

export interface AdminOrderFilters {
  status?: OrderStatus | "";
  channel?: OrderChannel | "";
  search?: string;
  page?: number;
}

export function fetchAdminOrders(
  filters: AdminOrderFilters,
  signal?: AbortSignal,
): Promise<OrderListResponse> {
  return apiFetch<OrderListResponse>(
    withQuery("/api/admin/orders", {
      status: filters.status || undefined,
      channel: filters.channel || undefined,
      search: filters.search,
      page: filters.page && filters.page > 1 ? filters.page : undefined,
    }),
    { signal },
  );
}

export function fetchAdminOrder(
  id: string,
  signal?: AbortSignal,
): Promise<OrderDetail> {
  return apiFetch<OrderDetail>(
    `/api/admin/orders/${encodeURIComponent(id)}`,
    { signal },
  );
}

export function createPosOrder(
  payload: CreateOrderPayload,
  idempotencyKey: string,
): Promise<Order> {
  return apiFetch<Order>("/api/admin/orders", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(payload),
  });
}

export function updateOrderStatus(
  id: string,
  status: "CONFIRMED" | "READY" | "COMPLETED",
): Promise<Order> {
  return apiFetch<Order>(
    `/api/admin/orders/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}

export function updateOrderPayment(
  id: string,
  paymentStatus: PaymentStatus,
): Promise<Order> {
  return apiFetch<Order>(
    `/api/admin/orders/${encodeURIComponent(id)}/payment`,
    {
      method: "PATCH",
      body: JSON.stringify({ paymentStatus }),
    },
  );
}

export function cancelOrder(id: string): Promise<Order> {
  return apiFetch<Order>(
    `/api/admin/orders/${encodeURIComponent(id)}/cancel`,
    { method: "POST" },
  );
}

export function fetchAuditLogs(
  signal?: AbortSignal,
): Promise<AuditLogListResponse> {
  return apiFetch<AuditLogListResponse>("/api/admin/audit-logs", { signal });
}

/* ---------- Admin jobs ---------- */

export interface AdminJobFilters {
  status?: JobRunStatus | "";
  name?: JobName | "";
}

export function fetchAdminJobs(
  filters: AdminJobFilters,
  signal?: AbortSignal,
): Promise<JobListResponse> {
  return apiFetch<JobListResponse>(
    withQuery("/api/admin/jobs", {
      status: filters.status || undefined,
      name: filters.name || undefined,
    }),
    { signal },
  );
}

export function triggerReconciliation(options?: {
  simulateFailure?: boolean;
}): Promise<JobRun> {
  return apiFetch<JobRun>("/api/admin/jobs/reconciliation", {
    method: "POST",
    body: JSON.stringify({
      simulateFailure: options?.simulateFailure === true,
    }),
  });
}

export function retryJob(id: string): Promise<JobRun> {
  return apiFetch<JobRun>(
    `/api/admin/jobs/${encodeURIComponent(id)}/retry`,
    { method: "POST" },
  );
}
