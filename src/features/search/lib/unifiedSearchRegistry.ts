import { createCoreRegistryIndex, type CoreEntity, type CoreRegistry } from "@/core";
import { getCollectionCoreEntities } from "@/features/collections";
import { getElementCoreEntities } from "@/features/elements/lib/elementCoreSource";
import { getGames } from "@/features/games";
import { toGameCoreEntities } from "@/features/games/lib/gameCoreAdapter";
import { getPublicTools } from "@/features/tools/registry";
import { toToolCoreEntities } from "@/features/tools/lib/toolCoreAdapter";
import { toolWorkflows } from "@/features/tools/workflows";
import { toWorkflowCoreEntities } from "@/features/tools/workflows/workflowCoreAdapter";
import { getAtlasSearchEntities } from "./atlasSearchAdapter";

/** Everything built from code. It cannot change while the server runs. */
let staticEntities: { before: CoreEntity[]; after: CoreEntity[] } | null = null;

function getStaticEntities() {
  staticEntities ??= {
    before: [
      ...toToolCoreEntities(getPublicTools()),
      ...toGameCoreEntities(getGames().filter((game) => (game.visibility ?? "public") === "public")),
    ],
    after: [
      ...toWorkflowCoreEntities(toolWorkflows),
      ...getCollectionCoreEntities(),
      ...getAtlasSearchEntities(),
    ],
  };
  return staticEntities;
}

/** Explore projects can change at any time, so they are read on every call. */
export async function getUnifiedSearchEntities(): Promise<CoreEntity[]> {
  const { before, after } = getStaticEntities();
  return [...before, ...(await getElementCoreEntities()), ...after];
}

export async function createUnifiedSearchRegistry(): Promise<CoreRegistry<CoreEntity>> {
  return {
    id: "unified-search",
    title: "Darma Unified Search",
    description: "Search-ready registry combining Tools, Games, Explore projects, Workflows, Collections, Resources, and the Tech Atlas.",
    items: await getUnifiedSearchEntities(),
  };
}

export async function createUnifiedSearchIndex() {
  return createCoreRegistryIndex([await createUnifiedSearchRegistry()]);
}
