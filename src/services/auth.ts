import { Role } from "@/constants/roles";
import { setTokenProvider, httpPost } from "./http";

/**
 * In-memory auth header store used by the HTTP interceptors.
 * The stored value should be the FULL header value (e.g., "Bearer <token>").
 */
let authHeaderValue: string | null = null;

// Persist auth header in localStorage to survive reloads
const AUTH_HEADER_STORAGE_KEY = "auth:header";

// Seed initial value from storage if available
try {
  const persisted = typeof window !== "undefined" ? window.localStorage?.getItem(AUTH_HEADER_STORAGE_KEY) : null;
  if (persisted) {
    authHeaderValue = persisted;
  }
} catch {
  // ignore storage access errors
}

/**
 * Set the auth token using a scheme (default "Bearer").
 * Example: setAuthToken("abc123") stores "Bearer abc123".
 */
export function setAuthToken(token: string, scheme: string = "Bearer"): void {
  authHeaderValue = token ? `${scheme} ${token}` : null;
  try {
    if (authHeaderValue) {
      window.localStorage?.setItem(AUTH_HEADER_STORAGE_KEY, authHeaderValue);
    } else { 
      window.localStorage?.removeItem(AUTH_HEADER_STORAGE_KEY);
    }
  } catch {}
}

/**
 * Set the raw auth header to be sent as-is.
 * Example: setRawAuthHeader("ApiKey xyz") or setRawAuthHeader("Bearer abc123")
 */
export function setRawAuthHeader(headerValue: string | null): void {
  authHeaderValue = headerValue;
  try {
    if (headerValue) {
      window.localStorage?.setItem(AUTH_HEADER_STORAGE_KEY, headerValue);
    } else {
      window.localStorage?.removeItem(AUTH_HEADER_STORAGE_KEY);
    }
  } catch {}
}

/** Clear any previously set auth header. */
export function clearAuthToken(): void {
  authHeaderValue = null;
  try {
    window.localStorage?.removeItem(AUTH_HEADER_STORAGE_KEY);
  } catch {}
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
    try {
      if (token) {
        window.localStorage?.setItem(AUTH_HEADER_STORAGE_KEY, token);
      } else {
        window.localStorage?.removeItem(AUTH_HEADER_STORAGE_KEY);
      }
    } catch {}
  },
  async clearToken() {
    authHeaderValue = null;
    try {
      window.localStorage?.removeItem(AUTH_HEADER_STORAGE_KEY);
    } catch {}
  },
});

export interface AuthResponse {
  id_token?: string;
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
  const token = res.id_token ?? res.accessToken ?? res.token;
  if (!token) {
    throw new Error("Authentication succeeded but no token was returned");
  }
  setAuthToken(token, scheme);
  return res;
}

/**
 * POST /register.
 * then create the appropriate profile based on the role
 * Returns the response body (envelope is unwrapped by default).
 */
export interface SignUpInput {
  login: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  role: Role;
}

/**
 * POST /register with account information.
 * Role is currently not sent to /register; use it for post-registration flows if needed.
 */
export async function signUp(payload: SignUpInput): Promise<void> {
  const { login, firstName, lastName, email, password, phone } = payload;
  return httpPost<
    void,
    { login: string; firstName: string; lastName: string; email: string; password: string; phone: string }
  >("/register", { login, firstName, lastName, email, password, phone });
}
