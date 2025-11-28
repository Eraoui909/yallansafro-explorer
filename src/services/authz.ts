import { getAuthHeader, clearAuthToken } from "./auth";

const AUTH_HEADER_STORAGE_KEY = "auth:header";

/**
 * Returns the active Authorization header string (e.g., "Bearer <token>")
 * - Prefers in-memory header from auth service
 * - Falls back to localStorage for persistence across reloads
 */
export function getActiveAuthHeader(): string | null {
  try {
    return getAuthHeader() || window.localStorage?.getItem(AUTH_HEADER_STORAGE_KEY) || null;
  } catch {
    return getAuthHeader();
  }
}

export function persistAuthHeader(header: string | null) {
  try {
    if (header) {
      window.localStorage?.setItem(AUTH_HEADER_STORAGE_KEY, header);
    } else {
      window.localStorage?.removeItem(AUTH_HEADER_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearAuth() {
  persistAuthHeader(null);
  clearAuthToken();
}

export function isAuthenticated(): boolean {
  return !!getActiveAuthHeader();
}

function extractTokenFromHeader(header: string | null): string | null {
  if (!header) return null;
  const parts = header.split(" ");
  if (parts.length === 1) return parts[0] || null;
  return parts[parts.length - 1] || null;
}

function base64UrlDecode(input: string): string {
  // Convert base64url to base64
  let b64 = input.replace(/-/g, "+").replace(/_/g, "/");
  // Pad with '='
  const pad = b64.length % 4;
  if (pad) b64 += "=".repeat(4 - pad);
  if (typeof atob !== "undefined") {
    return atob(b64);
  }
  // Fallback for environments without atob (shouldn't happen in browser)
  return Buffer.from(b64, "base64").toString("binary");
}

function safeDecodeJwt(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const payload = base64UrlDecode(parts[1]);
    const obj = JSON.parse(decodeURIComponent(escape(payload)));
    return obj && typeof obj === "object" ? (obj as Record<string, unknown>) : null;
  } catch {
    // Safari may not support unescape/escape; try simple parse
    try {
      const parts = token.split(".");
      const payload = base64UrlDecode(parts[1]);
      return JSON.parse(payload);
    } catch {
      return null;
    }
  }
}

function toStringArray(input: unknown): string[] {
  if (!input) return [];
  if (Array.isArray(input)) return input.map((v) => String(v)).filter(Boolean);
  if (typeof input === "string") return input.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
  return [];
}

function getRolesFromClaims(claims: Record<string, unknown> | null): string[] {
  if (!claims) return [];
  // Common claim names across IdPs
  const candidates: unknown[] = [
    claims["roles"],
    claims["role"],
    claims["authorities"],
    claims["permissions"],
    claims["permission"],
    claims["auth"], // often a space-delimited string
    // Namespaced or custom can be added here if needed
  ];
  console.log("candidates = " + candidates);
  for (const c of candidates) {
    const arr = toStringArray(c);
    if (arr.length) return arr.map((r) => r.toLowerCase());
  }
  return [];
}

export function getCurrentClaims(): Record<string, unknown> | null {
  const header = getActiveAuthHeader();
  const token = extractTokenFromHeader(header);
  if (!token) return null;
  return safeDecodeJwt(token);
}

export function getRoles(): string[] {
  return getRolesFromClaims(getCurrentClaims());
}

export function hasAnyRole(allowed: string[] = []): boolean {
  if (!allowed || allowed.length === 0) return true;
  const userRoles = getRoles();
  if (userRoles.length === 0) return false;
  const set = new Set(userRoles.map((r) => r.toLowerCase()));
  return allowed.some((r) => set.has(r.toLowerCase()));
}
