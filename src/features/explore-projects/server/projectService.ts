import { createHash, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import vm from "node:vm";

import { Prisma, type ExploreProject, type PrismaClient } from "@prisma/client";

import { slugify } from "@/lib/slug";
import { ASSET_LIMITS, checkAsset, formatBytes } from "../domain/assets";
import { hasBlockingIssue, reviewProject, type ReviewIssue } from "../domain/review";
import { projectMetadataSchema, projectSourceSchema, type ProjectCreateInput, type ProjectUpdateInput } from "../domain/schemas";
import type { ManagedProjectDetail, ProjectAsset, ProjectMetadata, ProjectSource } from "../domain/types";
import { getDraftContentBasePath } from "./contentToken";
import { ProjectError } from "./errors";

export const DRAFT_SCOPE = "draft";
const REVISIONS_KEPT = 20;
const TRANSACTION = { maxWait: 10_000, timeout: 20_000 };

type Tx = Prisma.TransactionClient;

export type ProjectServiceDeps = {
  db: PrismaClient;
  /** Every slug the bundled catalog owns, public or not, plus redirects. */
  getReservedSlugs: () => Promise<ReadonlySet<string>>;
};

const toJson = (value: ProjectMetadata | ProjectSource) => value as unknown as Prisma.InputJsonValue;
export const parseMetadata = (value: unknown): ProjectMetadata =>
  projectMetadataSchema.parse(value) as ProjectMetadata;
export const parseSource = (value: unknown): ProjectSource =>
  projectSourceSchema.parse(value) as ProjectSource;

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

const conflict = () =>
  new ProjectError("conflict", "Someone else changed this project after you opened it. Your changes have not been saved.");

/** Compiles without running. Module syntax is left to the browser preview. */
function findSyntaxError(source: ProjectSource): ReviewIssue | null {
  if (source.scriptType !== "classic" || !source.js.trim()) return null;
  try {
    new vm.Script(source.js, { filename: "script.js" });
    return null;
  } catch (error) {
    return {
      severity: "error",
      area: "code",
      message: `The JavaScript cannot run: ${error instanceof Error ? error.message : "syntax error"}. If it uses import, set the script type to Module.`,
    };
  }
}

export class ExploreProjectService {
  constructor(private readonly deps: ProjectServiceDeps) {}

  private get db() {
    return this.deps.db;
  }

  async get(id: string): Promise<ManagedProjectDetail> {
    const project = await this.db.exploreProject.findUnique({
      where: { id },
      include: {
        revisions: { select: { id: true, number: true, title: true, createdAt: true }, orderBy: { number: "desc" } },
        assets: { where: { scope: DRAFT_SCOPE }, orderBy: { path: "asc" } },
      },
    });
    if (!project) throw new ProjectError("not-found", "This project no longer exists.");

    return {
      id: project.id,
      slug: project.slug,
      title: project.title,
      status: project.status,
      metadata: parseMetadata(project.metadata),
      source: parseSource(project.source),
      assets: project.assets.map(toAsset),
      version: project.version,
      hasUnpublishedChanges: project.hasUnpublishedChanges,
      slugLocked: project.firstPublishedAt !== null,
      publicPath: project.status === "published" ? `/elements/${project.slug}` : null,
      publishedAt: project.publishedAt?.toISOString() ?? null,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
      revisions: project.revisions.map((revision) => ({
        id: revision.id,
        number: revision.number,
        title: revision.title,
        createdAt: revision.createdAt.toISOString(),
        isLive: revision.id === project.publishedRevisionId,
      })),
      draftAssetBasePath: await getDraftContentBasePath(project.id),
    };
  }

  /** Throws when saving cannot work, so the editor can warn before any work is lost. */
  async checkStorage(): Promise<void> {
    await this.db.exploreProject.findFirst({ select: { id: true } });
  }

  /**
   * A retry sends the same id, so a save whose answer was lost is found again
   * instead of being repeated. It never replaces work that differs.
   */
  async create(input: ProjectCreateInput, userId: number, id: string = randomUUID()): Promise<ManagedProjectDetail> {
    const findEarlier = async () => {
      if (await this.isAlreadySaved(id, input, userId)) return this.get(id);
      if (await this.db.exploreProject.findUnique({ where: { id }, select: { id: true } })) {
        throw new ProjectError("already-saved", "An earlier version of this project was already saved. Your latest changes have not been saved.");
      }
      return null;
    };
    const earlier = await findEarlier();
    if (earlier) return earlier;

    const slug = await this.resolveSlug(input.slug, input.title);
    try {
      await this.db.exploreProject.create({
        data: {
          id,
          slug,
          title: input.title,
          metadata: toJson(input.metadata),
          source: toJson(input.source),
          createdById: userId,
          updatedById: userId,
        },
        select: { id: true },
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Either the same save arrived twice at once, or the address was taken.
      const simultaneous = await findEarlier();
      if (simultaneous) return simultaneous;
      throw slugTaken();
    }
    return this.get(id);
  }

  /** True when this administrator's stored copy already has exactly this content. */
  private async isAlreadySaved(id: string, input: ProjectCreateInput, userId: number): Promise<boolean> {
    const stored = await this.db.exploreProject.findUnique({
      where: { id },
      select: { slug: true, title: true, metadata: true, source: true, updatedById: true },
    });
    return (
      stored !== null &&
      stored.updatedById === userId &&
      stored.title === input.title &&
      (!input.slug || stored.slug === input.slug) &&
      isDeepStrictEqual(parseMetadata(stored.metadata), input.metadata) &&
      isDeepStrictEqual(parseSource(stored.source), input.source)
    );
  }

  async update(id: string, input: ProjectUpdateInput, userId: number): Promise<ManagedProjectDetail> {
    const current = await this.db.exploreProject.findUnique({
      where: { id },
      select: { slug: true, firstPublishedAt: true },
    });
    if (!current) throw new ProjectError("not-found", "This project no longer exists.");

    let slug = current.slug;
    if (current.firstPublishedAt) {
      if (input.slug && input.slug !== current.slug) {
        throw new ProjectError("slug-locked", "This address has been published, so it can no longer change.");
      }
    } else if (input.slug !== current.slug) {
      slug = await this.resolveSlug(input.slug, input.title, id);
    }

    await this.guardSlug(() =>
      this.db.$transaction(async (tx) => {
        const project = await lockProject(tx, id, input.expectedVersion);
        if (project.status === "archived") {
          throw new ProjectError("invalid-state", "Restore this project before editing it.");
        }
        await tx.exploreProject.update({
          where: { id },
          data: {
            slug,
            title: input.title,
            metadata: toJson(input.metadata),
            source: toJson(input.source),
            version: { increment: 1 },
            hasUnpublishedChanges: true,
            updatedById: userId,
          },
        });
      }, TRANSACTION),
    ).catch(async (error) => {
      // A retry after a lost answer looks like a conflict with yourself.
      if (error instanceof ProjectError && error.code === "conflict" && (await this.isAlreadySaved(id, input, userId))) return;
      throw error;
    });
    return this.get(id);
  }

  async publish(id: string, expectedVersion: number, userId: number): Promise<ManagedProjectDetail> {
    const reserved = await this.deps.getReservedSlugs();

    await this.db.$transaction(async (tx) => {
      const project = await lockProject(tx, id, expectedVersion);
      if (project.status === "archived") {
        throw new ProjectError("invalid-state", "Restore this project before publishing it.");
      }
      if (reserved.has(project.slug)) {
        throw new ProjectError("slug-taken", `The address "${project.slug}" belongs to a bundled project. Choose another.`);
      }

      const metadata = parseMetadata(project.metadata);
      const source = parseSource(project.source);
      const assets = await tx.exploreProjectAsset.findMany({ where: { projectId: id, scope: DRAFT_SCOPE } });

      const issues = reviewProject({ title: project.title, slug: project.slug, metadata, source, assets: assets.map(toAsset) });
      const syntaxError = findSyntaxError(source);
      if (syntaxError) issues.push(syntaxError);
      if (hasBlockingIssue(issues)) {
        throw new ProjectError("review-failed", "This project is not ready to publish.", issues);
      }

      const latest = await tx.exploreProjectRevision.aggregate({ where: { projectId: id }, _max: { number: true } });
      const revisionId = randomUUID();
      await tx.exploreProjectRevision.create({
        data: {
          id: revisionId,
          projectId: id,
          number: (latest._max.number ?? 0) + 1,
          slug: project.slug,
          title: project.title,
          metadata: toJson(metadata),
          source: toJson(source),
          createdById: userId,
        },
      });
      await copyAssets(tx, assets, id, revisionId);

      const now = new Date();
      await tx.exploreProject.update({
        where: { id },
        data: {
          status: "published",
          publishedRevisionId: revisionId,
          publishedAt: now,
          firstPublishedAt: project.firstPublishedAt ?? now,
          hasUnpublishedChanges: false,
          version: { increment: 1 },
          updatedById: userId,
        },
      });
      await pruneRevisions(tx, id, revisionId);
    }, TRANSACTION);
    return this.get(id);
  }

  async unpublish(id: string, expectedVersion: number, userId: number) {
    return this.transition(id, expectedVersion, userId, ["published"], "draft");
  }

  async archive(id: string, expectedVersion: number, userId: number) {
    return this.transition(id, expectedVersion, userId, ["draft", "published"], "archived");
  }

  async restore(id: string, expectedVersion: number, userId: number) {
    return this.transition(id, expectedVersion, userId, ["archived"], "draft");
  }

  private async transition(
    id: string,
    expectedVersion: number,
    userId: number,
    from: ExploreProject["status"][],
    to: "draft" | "archived",
  ): Promise<ManagedProjectDetail> {
    await this.db.$transaction(async (tx) => {
      const project = await lockProject(tx, id, expectedVersion);
      if (!from.includes(project.status)) {
        throw new ProjectError("invalid-state", `This project is ${project.status}, so that action does not apply.`);
      }
      await tx.exploreProject.update({
        where: { id },
        data: {
          status: to,
          publishedRevisionId: null,
          hasUnpublishedChanges: true,
          version: { increment: 1 },
          updatedById: userId,
        },
      });
    }, TRANSACTION);
    return this.get(id);
  }

  /** Copies an earlier published version into the working copy. The live page does not change. */
  async restoreRevision(id: string, expectedVersion: number, revisionId: string, userId: number) {
    await this.db.$transaction(async (tx) => {
      const project = await lockProject(tx, id, expectedVersion);
      if (project.status === "archived") {
        throw new ProjectError("invalid-state", "Restore this project before changing it.");
      }
      const revision = await tx.exploreProjectRevision.findFirst({ where: { id: revisionId, projectId: id } });
      if (!revision) throw new ProjectError("not-found", "That version is no longer available.");

      const replaced = await tx.exploreProjectAsset.findMany({ where: { projectId: id, scope: DRAFT_SCOPE } });
      await tx.exploreProjectAsset.deleteMany({ where: { projectId: id, scope: DRAFT_SCOPE } });
      const assets = await tx.exploreProjectAsset.findMany({ where: { projectId: id, scope: revisionId } });
      await copyAssets(tx, assets, id, DRAFT_SCOPE);
      await releaseBlobs(tx, replaced);

      await tx.exploreProject.update({
        where: { id },
        data: {
          title: revision.title,
          metadata: revision.metadata as Prisma.InputJsonValue,
          source: revision.source as Prisma.InputJsonValue,
          hasUnpublishedChanges: true,
          version: { increment: 1 },
          updatedById: userId,
        },
      });
    }, TRANSACTION);
    return this.get(id);
  }

  async duplicate(id: string, userId: number): Promise<ManagedProjectDetail> {
    const original = await this.db.exploreProject.findUnique({
      where: { id },
      include: { assets: { where: { scope: DRAFT_SCOPE } } },
    });
    if (!original) throw new ProjectError("not-found", "This project no longer exists.");

    const title = `${original.title} (copy)`.slice(0, 200);
    const slug = await this.resolveSlug("", title);
    const copyId = await this.guardSlug(() =>
      this.db.$transaction(async (tx) => {
        const copy = await tx.exploreProject.create({
          data: {
            slug,
            title,
            metadata: original.metadata as Prisma.InputJsonValue,
            source: original.source as Prisma.InputJsonValue,
            createdById: userId,
            updatedById: userId,
          },
        });
        await copyAssets(tx, original.assets, copy.id, DRAFT_SCOPE);
        return copy.id;
      }, TRANSACTION),
    );
    return this.get(copyId);
  }

  async remove(id: string, expectedVersion: number): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const project = await lockProject(tx, id, expectedVersion);
      if (project.status === "published") {
        throw new ProjectError("invalid-state", "Unpublish or archive this project before deleting it.");
      }
      const assets = await tx.exploreProjectAsset.findMany({ where: { projectId: id } });
      await tx.exploreProject.delete({ where: { id } });
      await releaseBlobs(tx, assets);
    }, TRANSACTION);
  }

  async putAsset(id: string, rawPath: string, bytes: Uint8Array): Promise<ProjectAsset> {
    const check = checkAsset(rawPath, bytes);
    if (check.ok === false) {
      throw new ProjectError(bytes.byteLength > ASSET_LIMITS.maxFileBytes ? "too-large" : "invalid-asset", check.error);
    }
    const { path, mimeType } = check;
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const size = bytes.byteLength;

    return this.db.$transaction(async (tx) => {
      const project = await lockProject(tx, id);
      if (project.status === "archived") {
        throw new ProjectError("invalid-state", "Restore this project before changing its files.");
      }
      const existing = await tx.exploreProjectAsset.findMany({ where: { projectId: id, scope: DRAFT_SCOPE } });
      const replaced = existing.find((asset) => asset.path === path);
      // Two names that differ only by case would collide on most computers.
      const clash = existing.find((asset) => asset.path !== path && asset.path.toLowerCase() === path.toLowerCase());
      if (clash) throw new ProjectError("invalid-asset", `"${path}" clashes with the existing file "${clash.path}".`);
      if (!replaced && existing.length >= ASSET_LIMITS.maxFiles) {
        throw new ProjectError("too-large", `A project can have up to ${ASSET_LIMITS.maxFiles} files.`);
      }
      const total = existing.reduce((sum, asset) => sum + asset.size, 0) - (replaced?.size ?? 0) + size;
      if (total > ASSET_LIMITS.maxTotalBytes) {
        throw new ProjectError("too-large", `A project's files can total up to ${formatBytes(ASSET_LIMITS.maxTotalBytes)}.`);
      }

      await tx.exploreAssetBlob.upsert({
        where: { sha256 },
        create: { sha256, size, data: Buffer.from(bytes) },
        update: {},
        select: { sha256: true },
      });
      const saved = await tx.exploreProjectAsset.upsert({
        where: { projectId_scope_path: { projectId: id, scope: DRAFT_SCOPE, path } },
        create: { projectId: id, scope: DRAFT_SCOPE, path, mimeType, size, sha256 },
        update: { mimeType, size, sha256 },
      });
      if (replaced) await releaseBlobs(tx, [replaced]);
      await tx.exploreProject.update({ where: { id }, data: { hasUnpublishedChanges: true } });
      return toAsset(saved);
    }, TRANSACTION);
  }

  /** Removes a file from the working copy. A live page keeps its own copy until the next publish. */
  async removeAsset(id: string, path: string): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const project = await lockProject(tx, id);
      if (project.status === "archived") {
        throw new ProjectError("invalid-state", "Restore this project before changing its files.");
      }
      const asset = await tx.exploreProjectAsset.findUnique({
        where: { projectId_scope_path: { projectId: id, scope: DRAFT_SCOPE, path } },
      });
      if (!asset) throw new ProjectError("not-found", "That file has already been removed.");
      await tx.exploreProjectAsset.delete({ where: { id: asset.id } });
      await releaseBlobs(tx, [asset]);
      await tx.exploreProject.update({ where: { id }, data: { hasUnpublishedChanges: true } });
    }, TRANSACTION);
  }

  private async resolveSlug(requested: string, title: string, excludeId?: string): Promise<string> {
    const reserved = await this.deps.getReservedSlugs();
    const isTaken = async (slug: string) => {
      if (reserved.has(slug)) return true;
      const owner = await this.db.exploreProject.findUnique({ where: { slug }, select: { id: true } });
      return owner !== null && owner.id !== excludeId;
    };

    if (requested) {
      if (await isTaken(requested)) throw slugTaken(requested);
      return requested;
    }

    // Titles with no Latin letters or digits (Arabic, for example) slugify to "".
    const base = slugify(title).slice(0, 70).replace(/-$/, "") || `project-${randomUUID().slice(0, 8)}`;
    for (let suffix = 1; suffix <= 50; suffix += 1) {
      const candidate = suffix === 1 ? base : `${base}-${suffix}`;
      if (!(await isTaken(candidate))) return candidate;
    }
    return `${base}-${randomUUID().slice(0, 8)}`;
  }

  /** The database constraint settles races that the friendly check cannot see. */
  private async guardSlug<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (isUniqueViolation(error)) throw slugTaken();
      throw error;
    }
  }
}

function slugTaken(slug?: string): ProjectError {
  return new ProjectError("slug-taken", `${slug ? `The address "${slug}"` : "That address"} is already in use. Choose another.`);
}

function toAsset(asset: { path: string; mimeType: string; size: number; sha256: string }): ProjectAsset {
  return { path: asset.path, mimeType: asset.mimeType, size: asset.size, sha256: asset.sha256 };
}

async function lockProject(tx: Tx, id: string, expectedVersion?: number): Promise<ExploreProject> {
  await tx.$queryRaw`SELECT "id" FROM "ExploreProject" WHERE "id" = ${id} FOR UPDATE`;
  const project = await tx.exploreProject.findUnique({ where: { id } });
  if (!project) throw new ProjectError("not-found", "This project no longer exists.");
  if (expectedVersion !== undefined && project.version !== expectedVersion) throw conflict();
  return project;
}

async function copyAssets(tx: Tx, assets: readonly ProjectAsset[], projectId: string, scope: string): Promise<void> {
  if (assets.length === 0) return;
  await tx.exploreProjectAsset.createMany({
    data: assets.map((asset) => ({ ...toAsset(asset), projectId, scope })),
  });
}

/** Deletes file bytes only when no draft, revision or duplicate still uses them. */
async function releaseBlobs(tx: Tx, assets: readonly { sha256: string }[]): Promise<void> {
  if (assets.length === 0) return;
  await tx.exploreAssetBlob.deleteMany({
    where: { sha256: { in: assets.map((asset) => asset.sha256) }, assets: { none: {} } },
  });
}

async function pruneRevisions(tx: Tx, projectId: string, liveId: string): Promise<void> {
  const stale = await tx.exploreProjectRevision.findMany({
    where: { projectId, id: { not: liveId } },
    orderBy: { number: "desc" },
    skip: REVISIONS_KEPT - 1,
    select: { id: true },
  });
  if (stale.length === 0) return;
  const scopes = stale.map((revision) => revision.id);
  const assets = await tx.exploreProjectAsset.findMany({ where: { projectId, scope: { in: scopes } } });
  await tx.exploreProjectAsset.deleteMany({ where: { projectId, scope: { in: scopes } } });
  await tx.exploreProjectRevision.deleteMany({ where: { id: { in: scopes } } });
  await releaseBlobs(tx, assets);
}
