import { z } from "zod";

const EnvSchema = z.object({
  VITE_API_BASE_URL: z.string().min(1, "VITE_API_BASE_URL is required"),
  VITE_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  VITE_ENABLE_HTTP_LOGS: z.coerce.boolean().default(false),
  VITE_HTTP_WITH_CREDENTIALS: z.coerce.boolean().default(false),
  VITE_HTTP_REVIVE_DATES: z.coerce.boolean().default(false),
  VITE_AUTH_HEADER: z.string().min(1).default("Authorization"),
});

const parsed = EnvSchema.safeParse(import.meta.env);

if (!parsed.success) {
  const issues = parsed.error.errors
    .map((e) => `${e.path.join(".")}: ${e.message}`)
    .join("; ");
  throw new Error(`[Config] Invalid environment variables -> ${issues}`);
}

const e = parsed.data;

export const appConfig = Object.freeze({
  apiBaseUrl: e.VITE_API_BASE_URL.replace(/\/+$/, ""),
  requestTimeoutMs: e.VITE_REQUEST_TIMEOUT_MS,
  enableHttpLogs: e.VITE_ENABLE_HTTP_LOGS,
  httpWithCredentials: e.VITE_HTTP_WITH_CREDENTIALS,
  httpReviveDates: e.VITE_HTTP_REVIVE_DATES,
  authHeader: e.VITE_AUTH_HEADER,
} as const);

export type AppConfig = typeof appConfig;

// Optional: minimal startup log for visibility when enabled
if (appConfig.enableHttpLogs) {
  // eslint-disable-next-line no-console
  console.info("[Config] Loaded", {
    apiBaseUrl: appConfig.apiBaseUrl,
    requestTimeoutMs: appConfig.requestTimeoutMs,
    httpWithCredentials: appConfig.httpWithCredentials,
    httpReviveDates: appConfig.httpReviveDates,
    authHeader: appConfig.authHeader,
  });
}
