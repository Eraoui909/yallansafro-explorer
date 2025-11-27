import { setTokenProvider, httpPost } from "./http";

/**
 * In-memory auth header store used by the HTTP interceptors.
 * The stored value should be the FULL header value (e.g., "Bearer <token>").
 */
let authHeaderValue: string | null = null;

/**
 * Set the auth token using a scheme (default "Bearer").
 * Example: setAuthToken("abc123") stores "Bearer abc123".
 */
export function setAuthToken(token: string, scheme: string = "Bearer"): void {
  authHeaderValue = token ? `${scheme} ${token}` : null;
}

/**
 * Set the raw auth header to be sent as-is.
 * Example: setRawAuthHeader("ApiKey xyz") or setRawAuthHeader("Bearer abc123")
 */
export function setRawAuthHeader(headerValue: string | null): void {
  authHeaderValue = headerValue;
}

/** Clear any previously set auth header. */
export function clearAuthToken(): void {
  authHeaderValue = null;
}

/** Inspect the currently configured auth header value (for debugging). */
export function getAuthHeader(): string | null {
  return authHeaderValue;
}

// Register the token provider so interceptors can attach the header to requests
setTokenProvider({
  async getToken() {
    return authHeaderValue;
  },
  async setToken(token: string | null) {
    authHeaderValue = token;
  },
  async clearToken() {
    authHeaderValue = null;
  },
});

export interface AuthResponse {
  token?: string;
  accessToken?: string;
  user?: unknown;
  [key: string]: unknown;
}

/**
 * POST /authenticate with username/password.
 * Returns the response body (envelope is unwrapped by default).
 */
export async function authenticate(username: string, password: string): Promise<AuthResponse> {
  return httpPost<AuthResponse, { username: string; password: string }>("/authenticate", { username, password });
}

/**
 * High-level login helper:
 * - Calls /authenticate
 * - Extracts token/accessToken
 * - Stores it through setAuthToken (uses configured scheme, default "Bearer")
 */
export async function login(username: string, password: string, scheme = "Bearer"): Promise<AuthResponse> {
  const res = await authenticate(username, password);
  const token = res.id_token ?? res.accessToken;
  if (!token) {
    throw new Error("Authentication succeeded but no token was returned");
  }
  setAuthToken(token, scheme);
  return res;
}
