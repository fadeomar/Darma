import { describe, expect, it, vi } from "vitest";

import type { Element } from "@/features/elements/domain/element";
import { buildElementSearchSpec } from "@/features/elements/domain/search/elementSearch.spec";
import { ElementJsonRepository } from "@/features/elements/infra/json/elementJson.repository";
import { CatalogElementRepository } from "./catalogElement.repository";

const element = (id: string, change: Partial<Element> = {}): Element => ({
  id, slug: id, title: id, description: "", shortDescription: "", html: "", css: "", js: "", tags: [], mainCategory: ["games"],
  secondaryCategory: [], deleted: false, reviewed: true, createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01"), ...change,
});

function catalog(bundled: Element[], managed: Element[]) {
  const findManaged = vi.fn(async (match: (item: Element) => boolean) => managed.find(match) ?? null);
  const repository = new CatalogElementRepository({
    bundled: new ElementJsonRepository(async () => bundled),
    loadBundledPublic: async () => bundled,
    loadManaged: async () => managed,
    findManaged,
  });
  return { repository, findManaged };
}
const search = (q?: string) => buildElementSearchSpec({ filters: { q, mainCategory: ["games"] }, visibility: { mode: "public" } });

describe("CatalogElementRepository", () => {
  it("shows a managed project everywhere a bundled one appears", async () => {
    const { repository } = catalog([element("old")], [element("new", { createdAt: new Date("2026-12-01"), secondaryCategory: ["arcade"] })]);
    expect((await repository.search(search())).items.map((item) => item.id)).toEqual(["new", "old"]);
    expect((await repository.search(search("new"))).total).toBe(1);
    expect((await repository.listPublic()).map((item) => item.id)).toEqual(["old", "new"]);
    expect((await repository.getBySlug("new"))?.id).toBe("new");
    expect((await repository.getById("new"))?.id).toBe("new");
    expect(await repository.getPublicSecondaryCategories("games")).toEqual(["arcade"]);
  });

  it("keeps pending and deleted bundled records private", async () => {
    const { repository } = catalog([element("pending", { reviewed: false }), element("deleted", { deleted: true })], []);
    expect(await repository.listPublic()).toEqual([]);
    expect(await repository.getBySlug("pending")).toBeNull();
  });

  it("lets the bundled project keep a contested address", async () => {
    const { repository, findManaged } = catalog([element("a", { slug: "same" })], [element("b", { slug: "same" })]);
    expect((await repository.listPublic()).map((item) => item.id)).toEqual(["a"]);
    expect((await repository.getBySlug("same"))?.id).toBe("a");
    expect(findManaged).not.toHaveBeenCalled();
  });

  it("raises a storage failure rather than reporting a live project as missing", async () => {
    const { repository, findManaged } = catalog([element("old")], []);
    findManaged.mockRejectedValue(new Error("database down"));
    await expect(repository.getBySlug("unknown")).rejects.toThrow("database down");
    expect((await repository.getBySlug("old"))?.id).toBe("old");
  });
});
