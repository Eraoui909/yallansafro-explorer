Best-practice blueprint to add a service layer with Axios (no code changes yet)

Goals
- Centralize HTTP config and concerns (base URL, headers, timeouts, auth, errors).
- Enforce typed requests/responses and domain-level APIs.
- Keep components free of HTTP details and ready for caching/retries/testing.

1) Environment and configuration
- Define VITE_API_BASE_URL, VITE_REQUEST_TIMEOUT_MS (e.g., 15000), VITE_ENABLE_HTTP_LOGS in .env.local.
- Keep all runtime config read via import.meta.env and validated on app start.

2) Folder structure and naming
- src/services/http/ for low-level HTTP:
  - client.ts (Axios instance + config)
  - interceptors.ts (request/response)
  - errors.ts (AppError types, normalization)
  - middleware/ (optional: retry/backoff, logging)
- src/services/types/ for DTOs, envelopes, pagination, error codes.
- src/services/ per domain:
  - trips.service.ts, auth.service.ts, users.service.ts, etc.
- Do not import axios outside src/services/http.

3) Axios client setup
- Single Axios instance with:
  - baseURL from VITE_API_BASE_URL
  - timeout from VITE_REQUEST_TIMEOUT_MS
  - headers: Accept: application/json; Content-Type: application/json by default
  - withCredentials only if your API uses cookie-based auth
  - paramsSerializer to handle arrays and nested objects consistently.

4) Interceptors (centralized policies)
- Request:
  - Attach auth token (e.g., from in-memory or secure storage).
  - Correlation ID (uuid) header (e.g., X-Request-ID).
  - Accept-Language from navigator.languages[0] if applicable.
- Response:
  - Normalize API errors to a unified AppError shape (code, message, details).
  - Optional: Transparent date string to Date conversion.
  - Optional: Auto-refresh token flow guarded to avoid infinite loops.
- Ensure all errors reject with normalized AppError.

5) Typed HTTP helpers
- Small wrapper functions around axios instance (get/post/put/patch/delete) that:
  - Enforce generics on response body and request payload.
  - Unwrap API envelopes consistently (e.g., { data, meta }).
  - Convert and validate payloads (optionally with zod or similar).
  - Support AbortSignal for cancellation.

6) Domain service modules
- One file per domain encapsulating endpoints:
  - Pure functions like listTrips, getTripById, createTrip, etc.
  - Only accept/return typed data (DTO in, domain model out if mapping is needed).
  - No UI or side-effects (toasts/logging) in these modules.

7) Error strategy and UX
- Define AppError categories: validation, auth, forbidden, not-found, rate-limit, server, network, canceled, unknown.
- Map common codes to user-facing messages (no raw backend messages).
- Centralize toast triggering outside the services (e.g., in hooks or pages).
- Use consistent empty-state and skeleton patterns for loading/error.

8) Caching, retries, and data hooks
- Prefer using @tanstack/react-query for:
  - Query keys per domain (e.g., ["trips", id], ["trips", "list", params]).
  - CacheTime/staleTime defaults per resource type.
  - Mutation side-effects to invalidate or optimistically update caches.
  - Controlled retries (exponential backoff; disable for 4xx; limit attempts).
- Keep services framework-agnostic; put React-specific logic in custom hooks.

9) Cancellation, timeouts, and concurrency
- Support AbortSignal in service calls.
- Respect global timeout at axios instance level; allow overrides per call.
- Optional: concurrency limiting for bulk requests.

10) Pagination, filtering, sorting
- Standardize a PaginationParams and PaginatedResponse in src/services/types.
- Keep consistent param names (page, pageSize, sort, filters).
- Consistently return { items, page, pageSize, total }.

11) File uploads/downloads
- Uploads: use multipart/form-data; progress callbacks; size/type checks.
- Downloads: handle blob responses; Content-Disposition filename parsing; safe file saving.

12) Security hygiene
- Token storage strategy: prefer httpOnly cookies when possible; avoid localStorage for long-lived tokens; if using memory, handle refresh on reload if needed.
- CSRF: withCredentials + CSRF header if cookie auth.
- PII: scrub sensitive values in logs and error payloads.
- Never leak backend error details directly to users.

13) Observability and logging
- Request/response logging toggled via VITE_ENABLE_HTTP_LOGS.
- Integrate with Sentry or similar: breadcrumb each request and record AppError fields.
- Redact tokens and PII from logs.

14) Testing and mocking
- Unit-test domain services with mocked axios instance.
- Use MSW for integration and component tests to simulate API.
- Contract tests for DTO validation (e.g., zod parsing) to catch API drift.

15) Backward compatibility and versioning
- Version API base path (e.g., /api/v1).
- Gate new behavior behind feature flags where needed.
- Keep mapping layer between DTO and domain models to absorb backend changes.

16) Performance and network resilience
- Enable gzip/br compression on server; accept-encoding is automatic in browser.
- Debounce or dedupe duplicate inflight requests where relevant.
- Use ETags/If-None-Match or last-modified if server supports it.

17) Documentation and conventions
- README section: how to call services, error model, pagination, query keys, cancellation.
- Document naming and import rules: UI never imports axios; only domain services.
- Add an architectural decision record (ADR) for the service layer.

18) Migration plan
- Identify all components/pages calling fetch/axios directly.
- Replace with domain service calls; then wrap with react-query hooks.
- Remove duplicated HTTP logic from components; centralize to services.
- Add lint rule to prevent direct axios usage outside src/services/http.

Optional utilities to consider
- zod (schema validation/parsing), axios-retry (or custom retry), qs (params serialization), msw (mocking), @tanstack/react-query (data layer).

Following this checklist will give you a maintainable, testable, and typed service layer with Axios that scales with your app and isolates networking concerns from UI.