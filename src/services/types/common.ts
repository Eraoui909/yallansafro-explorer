export type ID = string;

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "NETWORK_ERROR"
  | "CANCELED"
  | "UNKNOWN";

/**
 * Convenience to build query objects without undefined/null fields.
 */
export function cleanQuery<T extends Record<string, unknown>>(q: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) continue;
    out[k] = v;
  }
  return out as Partial<T>;
}
