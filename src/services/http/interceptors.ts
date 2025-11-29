import type { AxiosError, AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";
import { appConfig } from "@/config/env";
import { normalizeHttpError, type AppError } from "./errors";

type MaybePromise<T> = T | Promise<T>;

export interface TokenProvider {
  getToken(): MaybePromise<string | null | undefined>;
  setToken?: (token: string | null) => MaybePromise<void>;
  clearToken?: () => MaybePromise<void>;
}

export interface InterceptorsDeps {
  tokenProvider?: TokenProvider;
  /**
   * Return a fresh access token (or null if refresh failed).
   * If provided, a guarded auto-refresh flow will kick in on 401 responses.
   */
  refreshToken?: () => MaybePromise<string | null | undefined>;
  /**
   * Optional callback invoked when auth refresh ultimately fails.
   * Ideal place to redirect to login or clear app state.
   */
  onAuthFailed?: () => void;
}

type AnyHeaders = Record<string, unknown>;

function uuidv4(): string {
  // Prefer secure UUID if available
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (typeof crypto !== "undefined" && typeof (crypto as any).randomUUID === "function") {
    return (crypto as any).randomUUID();
  }
  // Fallback
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    // eslint-disable-next-line no-mixed-operators
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function redactHeaders(headers?: AnyHeaders): AnyHeaders | undefined {
  if (!headers || typeof headers !== "object") return headers;
  try {
    const clone: AnyHeaders = { ...headers };
    const key = appConfig.authHeader;
    const lc = key.toLowerCase();
    for (const k of Object.keys(clone)) {
      if (k === key || k === lc || k.toLowerCase() === lc) {
        clone[k] = "***";
      }
    }
    return clone;
  } catch {
    return headers;
  }
}

function logRequest(config: AxiosRequestConfig) {
  if (!appConfig.enableHttpLogs) return;
  try {
    // eslint-disable-next-line no-console
    console.debug("[HTTP] ->", {
      method: String(config.method || "GET").toUpperCase(),
      url: config.baseURL ? `${config.baseURL}${config.url}` : config.url,
      headers: redactHeaders(config.headers as AnyHeaders),
      params: config.params,
      data: config.data,
    });
  } catch {}
}

function logResponse(resp: AxiosResponse, durationMs?: number) {
  if (!appConfig.enableHttpLogs) return;
  try {
    // eslint-disable-next-line no-console
    console.debug("[HTTP] <-", {
      status: resp.status,
      url: resp.config.baseURL ? `${resp.config.baseURL}${resp.config.url}` : resp.config.url,
      durationMs,
      data: resp.data,
      headers: resp.headers,
    });
  } catch {}
}

function logError(appErr: AppError, original?: unknown, durationMs?: number) {
  if (!appConfig.enableHttpLogs) return;
  try {
    // eslint-disable-next-line no-console
    console.warn("[HTTP] x", {
      category: appErr.category,
      status: appErr.status,
      code: appErr.code,
      message: appErr.message,
      url: appErr.url,
      method: appErr.method,
      requestId: appErr.requestId,
      durationMs,
      details: appErr.details,
      raw: undefined, // avoid dumping huge raw errors in logs by default
      originalType: original ? typeof original : "undefined",
    });
  } catch {}
}

// Transparent date revival (optional)
const ISO_DATE_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+\-]\d{2}:\d{2})$/;

function reviveDateStrings(input: unknown): unknown {
  if (input == null) return input;
  if (typeof input === "string") {
    if (ISO_DATE_RE.test(input)) {
      const d = new Date(input);
      if (!isNaN(d.getTime())) return d;
    }
    return input;
  }
  if (Array.isArray(input)) {
    for (let i = 0; i < input.length; i++) {
      (input as any)[i] = reviveDateStrings(input[i]);
    }
    return input;
  }
  if (typeof input === "object") {
    // avoid touching Date objects
    if (input instanceof Date) return input;
    const obj = input as Record<string, unknown>;
    for (const k of Object.keys(obj)) {
      obj[k] = reviveDateStrings(obj[k]);
    }
    return obj;
  }
  return input;
}

// Auth refresh guard state (shared per Axios instance setup call)
let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

async function runRefresh(deps: InterceptorsDeps): Promise<string | null> {
  if (!deps.refreshToken) return null;
  if (isRefreshing && refreshPromise) return refreshPromise;

  isRefreshing = true;
  refreshPromise = Promise.resolve(deps.refreshToken())
    .then(async (newToken) => {
      const token = newToken ?? null;
      // Persist token into provider if supported
      if (deps.tokenProvider?.setToken) {
        await deps.tokenProvider.setToken(token);
      } else if (!token && deps.tokenProvider?.clearToken) {
        await deps.tokenProvider.clearToken();
      }
      return token;
    })
    .catch(() => null)
    .finally(() => {
      isRefreshing = false;
    });

  const token = await refreshPromise;
  // Reset holder after awaited to let next 401 start a new refresh
  refreshPromise = null;
  return token;
}

export function setupInterceptors(instance: AxiosInstance, deps: InterceptorsDeps = {}) {
  // Request
  instance.interceptors.request.use(async (config) => {
    // Attach timing metadata
    (config as any)._start = Date.now();

    // Correlation ID
    const requestId = uuidv4();
    const headers = ((config.headers ??= {} as any) as Record<string, string>);
    headers["X-Request-ID"] = requestId;

    // Accept-Language
    try {
      const lang =
        (typeof navigator !== "undefined" && (navigator.languages?.[0] || (navigator as any).language)) ||
        undefined;
      if (lang) headers["Accept-Language"] = lang;
    } catch {
      // ignore
    }

    // Auth token
    if (deps?.tokenProvider) {
      const token = await deps.tokenProvider.getToken();
      if (token) {
        headers[appConfig.authHeader] = token;
      }
    }

    logRequest(config);
    return config;
  });

  // Response
  instance.interceptors.response.use(
    (resp) => {
      const start = (resp.config as any)._start as number | undefined;
      const duration = start ? Date.now() - start : undefined;

      // Optional transparent date revival
      if (appConfig.httpReviveDates && resp && typeof resp.data === "object" && resp.data !== null) {
        try {
          resp.data = reviveDateStrings(resp.data) as any;
        } catch {
          // best-effort only
        }
      }

      logResponse(resp, duration);
      return resp;
    },
    async (error: AxiosError | unknown) => {
      const maybeAxiosConfig = (error as AxiosError)?.config as (AxiosRequestConfig & {
        _start?: number;
        _retry?: boolean;
      }) | undefined;
      const start = maybeAxiosConfig?._start as number | undefined;
      const duration = start ? Date.now() - start : undefined;

      // Handle 401 with optional guarded refresh flow
      const isAxios = !!(error as AxiosError)?.isAxiosError;
      const status = (error as AxiosError)?.response?.status;
      const shouldAttemptRefresh =
        isAxios && status === 401 && !!deps.refreshToken && maybeAxiosConfig && !maybeAxiosConfig._retry;

      if (shouldAttemptRefresh) {
        try {
          maybeAxiosConfig._retry = true;

          // Run guarded refresh (shared promise)
          const freshToken = await runRefresh(deps);

          if (freshToken) {
            // Retry original request with fresh token header
            const hdrs = ((maybeAxiosConfig.headers ??= {} as any) as Record<string, string>);
            hdrs[appConfig.authHeader] = freshToken;
            return await instance.request(maybeAxiosConfig);
          }

          // Refresh failed: notify hook and fall through to normalized rejection
          deps.onAuthFailed?.();
        } catch (refreshErr) {
          // Refresh threw unexpectedly: notify hook and reject normalized error
          deps.onAuthFailed?.();
          const appErr = normalizeHttpError(refreshErr);
          logError(appErr, refreshErr, duration);
          return Promise.reject(appErr);
        }
      }

      // If 401 and no refresh flow is configured (or not attempted), notify auth failure
      if (isAxios && status === 401 && !shouldAttemptRefresh) {
        try {
          deps.onAuthFailed?.();
        } catch {}
      }

      // Normalize and reject all errors
      const appErr = normalizeHttpError(error);
      logError(appErr, error, duration);
      return Promise.reject(appErr);
    },
  );
}
