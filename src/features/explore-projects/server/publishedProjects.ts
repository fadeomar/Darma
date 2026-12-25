import { Prisma } from "@prisma/client";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";

import type { Element } from "@/features/elements/domain/element";
import { prisma } from "@/server/db/prisma";
import type { ProjectMetadata, ProjectSource } from "../domain/types";
import { getPublishedContentBasePath } from "./contentToken";
import { parseMetadata, parseSource } from "./projectService";

const CATALOG_TAG = "explore-published-projects";

/**
 * Publishing clears the cache at once in the deployment that handled it. The
 * time limit covers other deployments that share the database.
 */
const MAX_AGE_SECONDS = 300;

/** Everything public about a live project except its code. */
export type PublishedProject = {
  id: string;
  slug: string;
  title: string;
  metadata: ProjectMetadata;
  revisionId: string;
  revisionNumber: number;
  firstPublishedAt: string;
  publishedAt: string;
};

/** True until the migration has run, so the app can deploy ahead of it. */
function isTableMissing(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021";
}

async function readPublishedProjects(): Promise<PublishedProject[]> {
  try {
    const projects = await prisma.exploreProject.findMany({
      where: { status: "published", publishedRevisionId: { not: null } },
      select: { id: true, publishedRevisionId: true, firstPublishedAt: true, publishedAt: true },
    });
    if (projects.length === 0) return [];

    const revisions = await prisma.exploreProjectRevision.findMany({
      where: { id: { in: projects.map((project) => project.publishedRevisionId as string) } },
      select: { id: true, number: true, slug: true, title: true, metadata: true, createdAt: true },
    });
    const byId = new Map(revisions.map((revision) => [revision.id, revision]));

    return projects.flatMap((project) => {
      const revision = byId.get(project.publishedRevisionId as string);
      if (!revision) return [];
      const publishedAt = (project.publishedAt ?? revision.createdAt).toISOString();
      return [{
        id: project.id,
        slug: revision.slug,
        title: revision.title,
        metadata: parseMetadata(revision.metadata),
        revisionId: revision.id,
        revisionNumber: revision.number,
        firstPublishedAt: project.firstPublishedAt?.toISOString() ?? publishedAt,
        publishedAt,
      }];
    });
  } catch (error) {
    if (isTableMissing(error)) {
      console.warn("[explore] Managed projects are off: run `prisma migrate deploy` to create their tables.");
      return [];
    }
    throw error;
  }
}

/** Throws when the database is unreachable, so a live project never looks deleted. */
export const listPublishedProjects = unstable_cache(readPublishedProjects, [CATALOG_TAG], {
  tags: [CATALOG_TAG],
  revalidate: MAX_AGE_SECONDS,
});

const RETRY_AFTER_MS = 15_000;
let lastGood: PublishedProject[] = [];
let failedAt = 0;

/**
 * For pages that list many things. A database outage must not take down the
 * bundled catalog (or the site header, which carries search), so this falls
 * back to the last good answer and pauses before trying again.
 */
export async function listPublishedProjectsOrFallback(): Promise<PublishedProject[]> {
  if (Date.now() - failedAt < RETRY_AFTER_MS) return lastGood;
  try {
    lastGood = await listPublishedProjects();
    failedAt = 0;
  } catch (error) {
    failedAt = Date.now();
    console.error(`[explore] Managed projects are unavailable: ${error instanceof Error ? error.message : String(error)}`);
  }
  return lastGood;
}

/** Revisions never change, so their code can be cached by id. */
export async function getRevisionSource(revisionId: string): Promise<ProjectSource | null> {
  return unstable_cache(
    async () => {
      const revision = await prisma.exploreProjectRevision.findUnique({
        where: { id: revisionId },
        select: { source: true },
      });
      return revision ? parseSource(revision.source) : null;
    },
    ["explore-revision-source", revisionId],
    { tags: [CATALOG_TAG], revalidate: 86_400 },
  )();
}

/** Call only after the database change has been committed. */
export function refreshPublishedProjects(): void {
  lastGood = [];
  revalidateTag(CATALOG_TAG, { expire: 0 });
  revalidatePath("/sitemap.xml");
  revalidatePath("/api/search/index");
  revalidatePath("/api/search/routes");
}

export function toPublicElement(project: PublishedProject, source: ProjectSource | null): Element {
  const { metadata } = project;
  const { attribution } = metadata;
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    description: metadata.description,
    shortDescription: metadata.shortDescription,
    html: source?.html ?? "",
    css: source?.css ?? "",
    js: source?.js ?? "",
    tags: metadata.tags,
    mainCategory: metadata.mainCategory,
    secondaryCategory: metadata.secondaryCategory,
    deleted: false,
    reviewed: true,
    createdAt: new Date(project.firstPublishedAt),
    updatedAt: new Date(project.publishedAt),
    managed: {
      contentBasePath: getPublishedContentBasePath(project.id, project.revisionNumber),
      scriptType: source?.scriptType ?? "classic",
      technologies: metadata.technologies,
      difficulty: metadata.difficulty,
      thumbnail: metadata.thumbnail,
      attribution:
        attribution.origin === "third-party" || attribution.author || attribution.license
          ? {
              sourceUrl: attribution.sourceUrl,
              author: attribution.author,
              license: attribution.license,
              notice: attribution.notice,
            }
          : null,
    },
  };
}
