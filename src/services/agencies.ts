import { httpGet } from "./http";
import { cleanQuery, type ID } from "./types/common";
import { type ApiEnvelope, toPaginatedResponse } from "./types/envelope";

export interface Agency {
  id: ID;
  name: string;
  // Add any other fields your backend returns
  [key: string]: unknown;
}

export interface ListAgenciesQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  [key: string]: unknown;
}

export type AgenciesPage = {
  items: Agency[];
  page: number;
  pageSize: number;
  total: number;
};

/**
 * Fetch agencies with normalized pagination, regardless of backend shape:
 * - Supports either { data: Agency[], meta } envelope or { items, page, pageSize, total }.
 * - Pass query params (page, pageSize, search, etc.). Empty/undefined values are removed.
 * - Requires an auth token to be provided via setTokenProvider (see src/services/auth.ts helper).
 */
export async function listAgencies(query: ListAgenciesQuery = {}): Promise<AgenciesPage> {
  const params = cleanQuery(query);
  const body = await httpGet<ApiEnvelope<Agency[]> | AgenciesPage>("/agencies", {
    params,
    unwrap: false, // keep raw body to normalize shape
  });
  return toPaginatedResponse<Agency>(body);
}

/**
 * Simple variant that returns the array only (uses envelope unwrapping).
 * If the backend is strictly envelope-based ({ data: Agency[] }), this is convenient.
 */
export async function fetchAgencies(query: ListAgenciesQuery = {}): Promise<Agency[]> {
  const params = cleanQuery(query);

  return httpGet<Agency[]>("/agencies", { params });
}
