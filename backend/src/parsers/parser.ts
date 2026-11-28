export interface QueryParameters {
  skip?: string;
  take?: string;
  orderBy?: string;
}

export interface ParsedQueryParameters {
  skip?: number;
  take?: number;
  orderBy?: Record<string, string>;
}

/** Never return whole tables: bounded page size for every list endpoint. */
export const DEFAULT_PAGE_SIZE = 100;
export const MAX_PAGE_SIZE = 100;

export const QueryParser = {
  parseIntParam(value: string | undefined): number | undefined {
    if (value == null) {
      return undefined;
    }
    const parsed = Number.parseInt(value, 10);
    return Number.isNaN(parsed) ? undefined : parsed;
  },

  clampPageSize(take: number | undefined): number {
    if (take === undefined) {
      return DEFAULT_PAGE_SIZE;
    }
    return Math.min(Math.max(take, 1), MAX_PAGE_SIZE);
  },

  parseOrderBy(
    orderBy: string | undefined,
  ): Record<string, string> | undefined {
    if (orderBy !== undefined) {
      const [field, direction] = orderBy.split(":");
      return {
        [field]: direction?.toLowerCase() || "asc",
      };
    }
  },

  parseQueryParameters(parameters: QueryParameters): ParsedQueryParameters {
    const parser = QueryParser;
    const skip = parser.parseIntParam(parameters.skip);
    return {
      skip: skip !== undefined ? Math.max(skip, 0) : 0,
      take: parser.clampPageSize(parser.parseIntParam(parameters.take)),
      orderBy: parser.parseOrderBy(parameters.orderBy),
    };
  },
} as const;
