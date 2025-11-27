/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_REQUEST_TIMEOUT_MS?: string;
  readonly VITE_ENABLE_HTTP_LOGS?: string;
  readonly VITE_HTTP_WITH_CREDENTIALS?: string;
  readonly VITE_HTTP_REVIVE_DATES?: string;
  readonly VITE_AUTH_HEADER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
