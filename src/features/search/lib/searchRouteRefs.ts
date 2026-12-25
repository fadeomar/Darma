import { toCoreActivityRef, type CoreActivityEntityRef, type CoreEntity } from "@/core";

/**
 * The part of the search index that can match a visited pathname.
 *
 * Every page records its own visit, so this has to stay far smaller than the
 * full index: no keywords or tags, and no entries whose href points at a query
 * or a fragment, because a pathname can never equal those.
 */
export function getSearchRouteRefs(entities: readonly CoreEntity[]): CoreActivityEntityRef[] {
  const byHref = new Map<string, CoreActivityEntityRef>();
  for (const entity of entities) {
    if (!/^\/[^?#]*$/.test(entity.href) || byHref.has(entity.href)) continue;
    byHref.set(entity.href, toCoreActivityRef(entity));
  }
  return [...byHref.values()];
}
