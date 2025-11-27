export interface ApiMeta {
  page?: number;
  pageSize?: number;
  total?: number;
  [key: string]: unknown;
}

/**
 * Common API envelope: { data, meta? }
 */
export interface ApiEnvelope<T> {
  data: T;
  meta?: ApiMeta;
}

/**
 * Error payload shape some APIs return
 */
export interface ApiErrorPayload {
  code?: string;
  message?: string;
  details?: unknown;
}

/**
 * Normalize an API envelope or already-paginated body to a PaginatedResponse-like shape.
 * - If input is { data: T[], meta: { page, pageSize, total } }, convert to { items, page, pageSize, total }.
 * - If input already has { items, page, pageSize, total }, return as-is.
 */
export function toPaginatedResponse<T>(
  body:
    | ApiEnvelope<T[]>
    | { items: T[]; page: number; pageSize: number; total: number },
): { items: T[]; page: number; pageSize: number; total: number } {
  if ("items" in body && typeof body.page === "number") {
    return body;
  }
  const items = (body as ApiEnvelope<T[]>).data ?? [];
  const meta = (body as ApiEnvelope<T[]>).meta ?? {};
  return {
    items,
    page: typeof meta.page === "number" ? meta.page : 1,
    pageSize: typeof meta.pageSize === "number" ? meta.pageSize : items.length,
    total: typeof meta.total === "number" ? meta.total : items.length,
  };
}
