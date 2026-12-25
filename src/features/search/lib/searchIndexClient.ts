import type { CoreActivityEntityRef, CoreEntity } from "@/core";

export const SEARCH_INDEX_URL = "/api/search/index";
export const SEARCH_ROUTES_URL = "/api/search/routes";

/* Long enough for a slow mobile connection, short enough to reach the retry. */
const REQUEST_TIMEOUT_MS = 20_000;

/** Fetches once per page load. A failure is not cached, so callers can retry. */
export function createListLoader<T>(url: string) {
  let request: Promise<T[]> | null = null;

  return function load(): Promise<T[]> {
    request ??= fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
      .then(async (response) => {
        if (!response.ok) throw new Error(`${url} responded with ${response.status}`);
        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error(`${url} did not return a list`);
        return data as T[];
      })
      .catch((error: unknown) => {
        request = null;
        throw error;
      });
    return request;
  };
}

export const loadSearchIndex = createListLoader<CoreEntity>(SEARCH_INDEX_URL);
export const loadSearchRouteRefs = createListLoader<CoreActivityEntityRef>(SEARCH_ROUTES_URL);
