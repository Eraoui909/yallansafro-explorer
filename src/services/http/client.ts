import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from "axios";
import { appConfig } from "@/config/env";
import { setupInterceptors, type InterceptorsDeps, type TokenProvider } from "./interceptors";

type Primitive = string | number | boolean | null | undefined | Date;

/**
 * Deterministic params serializer:
 * - Arrays => repeated key=value&key=value
 * - Date => toISOString
 * - Objects => JSON.stringify (single key)
 * - null/undefined => skipped
 */
function serializeParams(params: Record<string, unknown> = {}): string {
  const usp = new URLSearchParams();

  const append = (key: string, value: Primitive | Primitive[]) => {
    if (value === null || value === undefined) return;
    if (Array.isArray(value)) {
      value.forEach((v) => append(key, v));
      return;
    }
    if (value instanceof Date) {
      usp.append(key, value.toISOString());
      return;
    }
    usp.append(key, String(value));
  };

  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined) continue;

    if (Array.isArray(v)) {
      append(k, v as Primitive[]);
    } else if (v instanceof Date) {
      append(k, v);
    } else if (typeof v === "object") {
      // Fallback for nested objects
      append(k, JSON.stringify(v as object));
    } else {
      append(k, v as Primitive);
    }
  }

  return usp.toString();
}

export const httpClient: AxiosInstance = axios.create({
  baseURL: appConfig.apiBaseUrl,
  timeout: appConfig.requestTimeoutMs,
  withCredentials: appConfig.httpWithCredentials,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
  paramsSerializer: {
    serialize: serializeParams,
  },
});

// Install interceptors with mutable deps that can be configured at runtime
const depsRef: InterceptorsDeps = {};
setupInterceptors(httpClient, depsRef);

export function setTokenProvider(provider?: TokenProvider) {
  depsRef.tokenProvider = provider;
}

/**
 * Configure an optional auth refresh handler.
 * When set, 401 responses will trigger a guarded refresh flow and retry once.
 */
export function setRefreshTokenHandler(
  handler?: () => string | null | undefined | Promise<string | null | undefined>,
) {
  depsRef.refreshToken = handler;
}

/**
 * Optional callback invoked when auth ultimately fails (e.g., after refresh fails).
 */
export function setOnAuthFailed(handler?: () => void) {
  depsRef.onAuthFailed = handler;
}

export type RequestOptions = AxiosRequestConfig & {
  /**
   * When true (default), unwraps standard API envelope { data, meta } and returns data.
   * Set to false to get the raw response body.
   */
  unwrap?: boolean;
};

function unwrapResponse<T>(resp: AxiosResponse<any>): T {
  // If API returns { data, meta }, extract data; else forward body as-is
  const body = resp.data;
  if (body && typeof body === "object" && "data" in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export async function httpGet<T = unknown>(url: string, config?: RequestOptions): Promise<T> {
  const resp = await httpClient.get(url, config);
  return config?.unwrap === false ? (resp.data as T) : unwrapResponse<T>(resp);
}

export async function httpPost<T = unknown, P = unknown>(
  url: string,
  payload?: P,
  config?: RequestOptions,
): Promise<T> {
  const resp = await httpClient.post(url, payload, config);
  return config?.unwrap === false ? (resp.data as T) : unwrapResponse<T>(resp);
}

export async function httpPut<T = unknown, P = unknown>(
  url: string,
  payload?: P,
  config?: RequestOptions,
): Promise<T> {
  const resp = await httpClient.put(url, payload, config);
  return config?.unwrap === false ? (resp.data as T) : unwrapResponse<T>(resp);
}

export async function httpPatch<T = unknown, P = unknown>(
  url: string,
  payload?: P,
  config?: RequestOptions,
): Promise<T> {
  const resp = await httpClient.patch(url, payload, config);
  return config?.unwrap === false ? (resp.data as T) : unwrapResponse<T>(resp);
}

export async function httpDelete<T = unknown>(url: string, config?: RequestOptions): Promise<T> {
  const resp = await httpClient.delete(url, config);
  return config?.unwrap === false ? (resp.data as T) : unwrapResponse<T>(resp);
}
