import type { FabricListResponse, PublicFabric } from "./types";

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

  const response = await fetch(path, { ...init, headers });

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

export interface CatalogFilters {
  search?: string;
  category?: string;
}

export function fetchCatalog(
  filters: CatalogFilters,
  signal?: AbortSignal,
): Promise<FabricListResponse> {
  const params = new URLSearchParams();
  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }
  if (filters.category?.trim()) {
    params.set("category", filters.category.trim());
  }
  const query = params.toString();
  return apiFetch<FabricListResponse>(
    `/api/catalog/fabrics${query ? `?${query}` : ""}`,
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
