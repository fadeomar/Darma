import { randomUUID } from "node:crypto";

import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ASSET_LIMITS } from "../domain/assets";
import { EMPTY_METADATA, EMPTY_SOURCE, type ManagedProjectDetail } from "../domain/types";
import { ProjectError } from "./errors";
import { ExploreProjectService } from "./projectService";

/**
 * These need a real Postgres, because row locks and constraints do the work.
 * Set EXPLORE_TEST_DATABASE_URL to a migrated local database to run them. Any
 * other host is refused, so they can never touch a shared one.
 */
const url = process.env.EXPLORE_TEST_DATABASE_URL ?? "";
const isLocal = /^postgres(ql)?:\/\/[^/]*@?(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

describe.skipIf(!isLocal)("ExploreProjectService", () => {
  const db = new PrismaClient({ datasourceUrl: url || "postgresql://unused@localhost/unused" });
  const service = new ExploreProjectService({ db, getReservedSlugs: async () => new Set(["qa-reserved"]) });
  const run = `qa-${Date.now().toString(36)}`;
  const created = new Set<string>();
  let userId = 0;

  const input = (name: string, change: object = {}) => ({
    title: `${run} ${name}`,
    slug: "",
    metadata: { ...EMPTY_METADATA, shortDescription: "A test.", mainCategory: ["games"] },
    source: { ...EMPTY_SOURCE, html: "<p>one</p>" },
    ...change,
  });
  const create = async (name: string, change: object = {}) => {
    const project = await service.create(input(name, change) as never, userId);
    created.add(project.id);
    return project;
  };
  const save = (project: ManagedProjectDetail, change: object) =>
    service.update(project.id, { title: project.title, slug: project.slug, metadata: project.metadata, source: project.source, expectedVersion: project.version, ...change } as never, userId);
  const code = (promise: Promise<unknown>) =>
    promise.then(() => "ok", (error) => { if (error instanceof ProjectError) return error.code; throw error; });
  const bytes = (text: string) => new TextEncoder().encode(text);

  beforeAll(async () => {
    process.env.AUTH_SECRET ??= "unit-test-secret-that-is-not-used-anywhere";
    userId = (await db.user.findFirstOrThrow({ select: { id: true } })).id;
  });
  afterAll(async () => {
    for (const id of created) {
      const project = await db.exploreProject.findUnique({ where: { id }, select: { status: true, version: true } });
      if (!project) continue;
      const version = project.status === "published" ? (await service.archive(id, project.version, userId)).version : project.version;
      await service.remove(id, version);
    }
    await db.$disconnect();
  });

  it("keeps the live version unchanged until the next publish", async () => {
    let project = await create("lifecycle");
    expect(project).toMatchObject({ status: "draft", publicPath: null, slugLocked: false });
    project = await service.publish(project.id, project.version, userId);
    expect(project).toMatchObject({ status: "published", publicPath: `/elements/${project.slug}`, hasUnpublishedChanges: false, slugLocked: true });

    const live = project.revisions[0].id;
    project = await save(project, { source: { ...EMPTY_SOURCE, html: "<p>two</p>" } });
    expect(project.hasUnpublishedChanges).toBe(true);
    expect((await db.exploreProjectRevision.findUniqueOrThrow({ where: { id: live } })).source).toMatchObject({ html: "<p>one</p>" });

    project = await service.publish(project.id, project.version, userId);
    expect(project.revisions.map((revision) => [revision.number, revision.isLive])).toEqual([[2, true], [1, false]]);
    project = await service.restoreRevision(project.id, project.version, live, userId);
    expect(project.source.html).toBe("<p>one</p>");
    expect(project.revisions[0].isLive).toBe(true);

    expect(await code(service.remove(project.id, project.version))).toBe("invalid-state");
    project = await service.unpublish(project.id, project.version, userId);
    expect(project).toMatchObject({ status: "draft", publicPath: null });
    project = await service.archive(project.id, project.version, userId);
    expect(await code(save(project, {}))).toBe("invalid-state");
    expect(await code(service.publish(project.id, project.version, userId))).toBe("invalid-state");
    project = await service.restore(project.id, project.version, userId);
    await service.remove(project.id, project.version);
    expect(await code(service.get(project.id))).toBe("not-found");
  });

  it("refuses to publish incomplete or broken projects and changes nothing", async () => {
    const empty = await create("incomplete", { metadata: EMPTY_METADATA });
    expect(await code(service.publish(empty.id, empty.version, userId))).toBe("review-failed");
    const broken = await create("broken", { source: { ...EMPTY_SOURCE, html: "<p>", js: "let = ;" } });
    expect(await code(service.publish(broken.id, broken.version, userId))).toBe("review-failed");
    expect(await service.get(broken.id)).toMatchObject({ status: "draft", version: broken.version, revisions: [] });
  });

  it("lets only one of two simultaneous saves win", async () => {
    const project = await create("conflict");
    const results = await Promise.all([code(save(project, { title: "A" })), code(save(project, { title: "B" }))]);
    expect(results.sort()).toEqual(["conflict", "ok"]);
  });

  it("saves a retried new project once, and never over different work", async () => {
    const id = randomUUID();
    created.add(id);
    const sent = input("retry") as never;
    const [a, b] = await Promise.all([service.create(sent, userId, id), service.create(sent, userId, id)]);
    const third = await service.create(sent, userId, id);
    expect([a.id, b.id, third.id]).toEqual([id, id, id]);
    expect(third.version).toBe(1);
    expect(await db.exploreProject.count({ where: { title: `${run} retry` } })).toBe(1);

    expect(await code(service.create(input("retry", { source: { ...EMPTY_SOURCE, html: "<p>newer</p>" } }) as never, userId, id))).toBe("already-saved");
    expect((await service.get(id)).source.html).toBe("<p>one</p>");
  });

  it("accepts a repeated save whose first answer was lost", async () => {
    const project = await create("lost answer");
    const change = { source: { ...EMPTY_SOURCE, html: "<p>two</p>" } };
    const first = await save(project, change);
    expect((await save(project, change)).version).toBe(first.version);
    expect(await code(save(project, { title: "Different" }))).toBe("conflict");
  });

  it("keeps every address unique, and fixed once published", async () => {
    const first = await create("address");
    expect((await create("address")).slug).toBe(`${first.slug}-2`);
    expect(await code(create("other", { slug: first.slug }))).toBe("slug-taken");
    expect(await code(create("other", { slug: "qa-reserved" }))).toBe("slug-taken");
    const slug = `${run}-race`;
    expect((await Promise.all([code(create("r1", { slug })), code(create("r2", { slug }))])).sort()).toEqual(["ok", "slug-taken"]);
    const live = await service.publish(first.id, first.version, userId);
    expect(await code(save(live, { slug: `${run}-moved` }))).toBe("slug-locked");
    expect((await create("arabic", { title: "قائمة تفاعلية" })).slug).toMatch(/^project-[0-9a-f]{8}$/);
  });

  it("shares file contents and removes them only when nothing uses them", async () => {
    const text = `${run} unique file`;
    let project = await create("files");
    const { sha256 } = await service.putAsset(project.id, "notes.txt", bytes(text));
    const stored = () => db.exploreAssetBlob.count({ where: { sha256 } });

    project = await service.publish(project.id, project.version, userId);
    const copy = await service.duplicate(project.id, userId);
    created.add(copy.id);
    expect(copy).toMatchObject({ status: "draft", revisions: [] });
    expect(copy.assets).toHaveLength(1);

    await service.removeAsset(project.id, "notes.txt");
    expect(await stored()).toBe(1);
    project = await service.unpublish(project.id, project.version, userId);
    await service.remove(project.id, project.version);
    expect(await stored()).toBe(1);
    await service.remove(copy.id, copy.version);
    expect(await stored()).toBe(0);
  });

  it("enforces file limits even for simultaneous uploads", async () => {
    const project = await create("limits");
    expect(await code(service.putAsset(project.id, "../x.txt", bytes("x")))).toBe("invalid-asset");
    expect(await code(service.putAsset(project.id, "x.exe", bytes("x")))).toBe("invalid-asset");
    expect(await code(service.putAsset(project.id, "big.txt", new Uint8Array(ASSET_LIMITS.maxFileBytes + 1).fill(65)))).toBe("too-large");
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) => code(service.putAsset(project.id, `${i}.txt`, new Uint8Array(ASSET_LIMITS.maxFileBytes).fill(65 + i)))),
    );
    expect(results.filter((result) => result === "ok")).toHaveLength(4);
    await service.removeAsset(project.id, `${results.indexOf("ok")}.txt`);
    await service.putAsset(project.id, "Notes.txt", bytes("x"));
    expect(await code(service.putAsset(project.id, "notes.txt", bytes("y")))).toBe("invalid-asset");
  });

  it("keeps the latest 20 published versions", async () => {
    let project = await create("history");
    for (let i = 0; i < 22; i += 1) project = await service.publish(project.id, project.version, userId);
    expect(project.revisions).toHaveLength(20);
    expect(project.revisions[0]).toMatchObject({ number: 22, isLive: true });
  });
});
