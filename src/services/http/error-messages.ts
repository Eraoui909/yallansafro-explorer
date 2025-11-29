import { normalizeHttpError, type AppError } from "./errors";

/**
 * Map specific HTTP status codes to user-friendly messages.
 * Extend/adjust this to fit your backend semantics.
 */
const STATUS_MESSAGES: Record<number, string> = {
  400: "Invalid request. Please check your input and try again.",
  401: "You must be signed in to continue.",
  403: "You do not have permission to perform this action.",
  404: "The requested resource was not found.",
  409: "A conflict occurred (e.g., username or email already in use).",
  422: "Some fields are invalid. Please review and correct them.",
  429: "Too many attempts. Please wait a moment and try again.",
  500: "A server error occurred. Please try again later.",
  502: "Bad gateway. Please try again later.",
  503: "Service unavailable. Please try again later.",
  504: "The request timed out. Please try again.",
};

/**
 * If your API returns error.code, add per-code messages here.
 * Populate with the exact codes your backend emits (examples below).
 */
const CODE_MESSAGES: Record<string, string> = {
  // Example codes — replace with your real API codes:
  USERNAME_TAKEN: "This username is already taken.",
  EMAIL_TAKEN: "An account with this email already exists.",
  WEAK_PASSWORD: "Your password is too weak. Please choose a stronger password.",
  INVALID_EMAIL: "Please enter a valid email address.",
  // Add more as needed...
};

/**
 * Convert any thrown error to a user-friendly string.
 * - Prefers backend error.code (if provided),
 * - Fallbacks to HTTP status maps,
 * - Then generic ranges (4xx/5xx),
 * - Finally the normalized message or a provided default.
 */
export function toUserMessage(error: unknown, defaultMessage?: string): string {
  const appErr = normalizeHttpError(error);

  // Prefer backend error code if present
  if (appErr.code && CODE_MESSAGES[appErr.code]) {
    return CODE_MESSAGES[appErr.code];
  }

  // Then map exact HTTP status code
  if (appErr.status && STATUS_MESSAGES[appErr.status]) {
    return STATUS_MESSAGES[appErr.status];
  }

  // Then use ranges for unknown codes
  if (appErr.status) {
    if (appErr.status >= 500) {
      return `A server error occurred (HTTP ${appErr.status}). Please try again later.`;
    }
    if (appErr.status >= 400) {
      return `We couldn't process your request (HTTP ${appErr.status}). Please check your input.`;
    }
  }

  // Fallback to normalized message or provided default
  return appErr.message || defaultMessage || "Something went wrong. Please try again.";
}

/**
 * Optional helper: extract field-level validation errors from common shapes.
 * If your backend returns { errors: [{ field, message }] } or similar,
 * transform it here to drive inline field errors.
 */
export function extractFieldErrors(error: unknown):
  | Record<string, string[]>
  | undefined {
  const appErr = normalizeHttpError(error);

  const details = appErr.details as any;
  if (!details || typeof details !== "object") return;

  // Example shape: { errors: [{ field: "email", message: "Invalid" }, ...] }
  if (Array.isArray(details?.errors)) {
    const out: Record<string, string[]> = {};
    for (const e of details.errors) {
      const field = typeof e?.field === "string" ? e.field : "_";
      const msg = typeof e?.message === "string" ? e.message : "Invalid value";
      (out[field] ||= []).push(msg);
    }
    return out;
  }

  // Example shape: { fieldErrors: { email: ["Invalid"], password: ["Too short"] } }
  if (details?.fieldErrors && typeof details.fieldErrors === "object") {
    return details.fieldErrors as Record<string, string[]>;
  }

  return;
}
