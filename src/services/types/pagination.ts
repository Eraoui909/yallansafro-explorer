export interface PaginationParams {
  page?: number;
  pageSize?: number;
  /**
   * Sort field(s). Convention: "field:asc" | "field:desc"
   */
  sort?: string | string[];
  /**
   * Arbitrary filter map; values can be primitives, arrays, or nested objects.
   */
  filters?: Record<string, unknown>;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}
