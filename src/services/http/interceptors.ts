import type { AxiosError, AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";
import { appConfig } from "@/config/env";
import { normalizeHttpError, type AppError } from "./errors";

type MaybePromise<T> = T | Promise<T>;

export interface TokenProvider {
  getToken(): MaybePromise<string | null | undefined>;
}

export interface InterceptorsDeps {
  tokenProvider?: TokenProvider;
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

export function setupInterceptors(instance: AxiosInstance, deps?: InterceptorsDeps) {
  // Request
  instance.interceptors.request.use(async (config) => {
    // Attach timing metadata
    (config as any)._start = Date.now();

    // Correlation ID
    const requestId = uuidv4();
    const headers = (config.headers ??= {} as any) as Record<string, string>;
    headers["X-Request-ID"] = requestId;

    // Accept-Language
    try {
      const lang =
        (typeof navigator !== "undefined" && (navigator.languages?.[0] || navigator.language)) ||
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
      logResponse(resp, duration);
      return resp;
    },
    (error: AxiosError | unknown) => {
      const maybeAxios = (error as AxiosError)?.config as any;
      const start = maybeAxios?._start as number | undefined;
      const duration = start ? Date.now() - start : undefined;

      const appErr = normalizeHttpError(error);
      logError(appErr, error, duration);

      return Promise.reject(appErr);
    },
  );
}
