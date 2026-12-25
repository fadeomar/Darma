// src/server/repositories/index.ts

import type { ElementAdminRepository } from "@/features/elements/domain/admin/elementAdmin.repository";
import {
  parseExplorerAdminContentSource,
  parseExplorerPublicContentSource,
  type ExplorerAdminContentSource,
} from "@/features/elements/config/explorerContentSource";
import { HISTORICAL_SLUGS } from "@/features/elements/config/historicalSlugs";
import type { Element } from "@/features/elements/domain/element";
import { ElementGitHubRepository } from "@/features/elements/infra/github/elementGitHub.repository";
import {
  FetchGitHubExplorerClient,
  getGitHubExplorerConfigFromEnv,
} from "@/features/elements/infra/github/githubExplorer.client";
import { loadExplorerElements } from "@/features/elements/infra/json/elementJson.loader";
import { ElementJsonRepository } from "@/features/elements/infra/json/elementJson.repository";
import { ElementPrismaAdminRepository } from "@/features/elements/infra/prisma/elementPrismaAdmin.repository";
import { ElementPrismaRepository } from "@/features/elements/infra/prisma/elementPrisma.repository";
import { toElementDomain } from "@/features/elements/infra/prisma/elementPrisma.mapper";
import { ExploreProjectService } from "@/features/explore-projects/server/projectService";
import {
  getRevisionSource,
  listPublishedProjects,
  listPublishedProjectsOrFallback,
  toPublicElement,
} from "@/features/explore-projects/server/publishedProjects";
import { prisma } from "@/server/db/prisma";
import { CatalogElementRepository } from "./catalogElement.repository";


export type Repositories = {
  element: CatalogElementRepository;
  adminElement: ElementAdminRepository;
};

/** Every bundled record, including pending and deleted ones. Admin use only. */
export async function loadAllBundledElements(): Promise<readonly Element[]> {
  const source = parseExplorerPublicContentSource(process.env.EXPLORER_CONTENT_SOURCE);
  if (source === "json") return loadExplorerElements();
  return (await prisma.element.findMany()).map(toElementDomain);
}

async function loadPublicBundledElements(): Promise<readonly Element[]> {
  const source = parseExplorerPublicContentSource(process.env.EXPLORER_CONTENT_SOURCE);
  if (source === "json") return loadExplorerElements();
  return (await prisma.element.findMany({ where: { reviewed: true, deleted: false } })).map(toElementDomain);
}

function createElementRepository(): CatalogElementRepository {
  const source = parseExplorerPublicContentSource(
    process.env.EXPLORER_CONTENT_SOURCE,
  );
  return new CatalogElementRepository({
    bundled: source === "json" ? new ElementJsonRepository() : new ElementPrismaRepository(),
    loadBundledPublic: loadPublicBundledElements,
    loadManaged: async () =>
      (await listPublishedProjectsOrFallback()).map((project) => toPublicElement(project, null)),
    findManaged: async (match) => {
      const project = (await listPublishedProjects()).find((item) => match(toPublicElement(item, null)));
      return project ? toPublicElement(project, await getRevisionSource(project.revisionId)) : null;
    },
  });
}

/** Checked against both bundled stores: the public one and the legacy table. */
async function getReservedSlugs(): Promise<ReadonlySet<string>> {
  const [bundled, legacy] = await Promise.all([
    loadAllBundledElements(),
    prisma.element.findMany({ where: { slug: { not: null } }, select: { slug: true } }),
  ]);
  return new Set([
    ...HISTORICAL_SLUGS.keys(),
    ...[...bundled, ...legacy].flatMap((element) => (element.slug ? [element.slug] : [])),
  ]);
}

export function getExploreProjectService(): ExploreProjectService {
  return new ExploreProjectService({ db: prisma, getReservedSlugs });
}

export function getExplorerAdminContentSource(): ExplorerAdminContentSource {
  return parseExplorerAdminContentSource(
    process.env.EXPLORER_ADMIN_CONTENT_SOURCE,
  );
}

export function createAdminElementRepository(
  source: ExplorerAdminContentSource = getExplorerAdminContentSource(),
): ElementAdminRepository {
  switch (source) {
    case "database":
      return new ElementPrismaAdminRepository(prisma);
    case "github":
      return new ElementGitHubRepository(
        new FetchGitHubExplorerClient(getGitHubExplorerConfigFromEnv()),
      );
  }
}

let repos: Repositories | null = null;

export function getRepositories(): Repositories {
  if (repos) return repos;

  repos = {
    element: createElementRepository(),
    adminElement: createAdminElementRepository(),
  };

  return repos;
}
