import type { CoreEntity } from "@/core/registry";
import { getRepositories } from "@/server/repositories";
import { toElementCoreEntities } from "./elementCoreAdapter";

/**
 * Project metadata for unified search, recommendations and the sitemap.
 *
 * Reads the same merged catalog as the Explore pages, so every entry here has
 * a working detail page. The adapter drops project code before anything
 * reaches the client.
 */
export async function getElementCoreEntities(): Promise<CoreEntity[]> {
  try {
    return toElementCoreEntities(await getRepositories().element.listPublic());
  } catch (error) {
    // Search must never take down the pages that render it.
    console.warn(`[search] Skipping Explorer projects: ${error instanceof Error ? error.message : String(error)}`);
    return [];
  }
}
