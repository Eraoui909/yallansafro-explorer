import axios from "axios";

export type AppErrorCategory =
  | "validation"
  | "auth"
  | "forbidden"
  | "not_found"
  | "rate_limit"
  | "server"
  | "network"
  | "canceled"
  | "unknown";

export interface AppError {
  category: AppErrorCategory;
  message: string;
  status?: number;
  code?: string;
  details?: unknown;
  url?: string;
  method?: string;
  requestId?: string;
  raw?: unknown;
}

export function isAppError(e: unknown): e is AppError {
  return !!e && typeof e === "object" && "category" in e && "message" in e;
}

function mapStatusToCategory(status?: number): AppErrorCategory {
  if (!status) return "unknown";
  if (status === 401) return "auth";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "validation";
  if (status === 422) return "validation";
  if (status === 429) return "rate_limit";
  if (status >= 500) return "server";
  if (status >= 400) return "validation";
  return "unknown";
}

/**
 * Extract a structured error payload from common API shapes:
 * - { error: { code, message, details } }
 * - { code, message, details }
 * - otherwise, returns undefined and caller will fallback
 */
function extractApiErrorPayload(data: unknown):
  | { code?: string; message?: string; details?: string }
  | undefined {
  if (!data || typeof data !== "object") return undefined;

  const maybeObj = data as Record<string, unknown>;
  if ("error" in maybeObj && maybeObj.error && typeof maybeObj.error === "object") {
    const err = maybeObj.error as Record<string, unknown>;
    return {
      code: typeof err.code === "string" ? err.code : undefined,
      message: typeof err.message === "string" ? err.message : undefined,
      details: typeof err.detail === "string" ? err.detail : undefined
    };
  }

  return {
    code: typeof maybeObj.status === "string" ? maybeObj.status : undefined,
    message: typeof maybeObj.message === "string" ? maybeObj.message : undefined,
    details: typeof maybeObj.detail === "string" ? maybeObj.detail : undefined,
  };
}

/**
 * Normalize any thrown error (Axios/non-Axios) to AppError
 */
export function normalizeHttpError(error: unknown): AppError {
  // Axios cancellation
  if (axios.isCancel(error) || (typeof error === "object" && error !== null && "code" in (error as any) && (error as any).code === "ERR_CANCELED")) {
    return {
      category: "canceled",
      message: "Request was canceled",
      raw: error,
    };
  }

  // Axios error handling
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const url = error.config?.url;
    const method = error.config?.method?.toUpperCase();
    const requestId =
      (error.response?.headers?.["x-request-id"] as string | undefined) ||
      (error.config?.headers?.["X-Request-ID"] as string | undefined) ||
      (error.config?.headers?.["x-request-id"] as string | undefined);

    const payload = extractApiErrorPayload(error.response?.data);
    const category = status ? mapStatusToCategory(status) : error.request ? "network" : "unknown";

    const message =
      payload?.details || payload?.message ||
      error.message ||
      (status ? `HTTP ${status}` : "Network/Unknown error");

    return {
      category,
      message,
      status,
      code: payload?.code,
      details: payload?.details ?? error.response?.data,
      url,
      method,
      requestId,
      raw: error,
    };
  }

  // Generic/fallback
  const message =
    typeof error === "string"
      ? error
      : (error as any)?.message || "Unknown error";
  return {
    category: "unknown",
    message,
    raw: error,
  };
}
