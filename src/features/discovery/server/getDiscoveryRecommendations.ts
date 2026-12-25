import type { CoreEntity, ResolveCoreRelationsOptions } from "@/core";
import { resolveCoreRelations } from "@/core";
import { getUnifiedSearchEntities } from "@/features/search/lib/unifiedSearchRegistry";

/*
 * Server-only: the unified registry reads the Explore catalog, so this module
 * must never enter a client bundle.
 */
export async function getDiscoveryRecommendations(source: CoreEntity, options: ResolveCoreRelationsOptions = {}) {
  return resolveCoreRelations(source, await getUnifiedSearchEntities(), options);
}
