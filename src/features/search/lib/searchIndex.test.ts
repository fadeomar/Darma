import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getIndex } from "@/app/api/search/index/route";
import { GET as getRoutes } from "@/app/api/search/routes/route";
import type { CoreEntity } from "@/core";
import { createListLoader } from "./searchIndexClient";
import { getSearchRouteRefs } from "./searchRouteRefs";
import { getUnifiedSearchEntities } from "./unifiedSearchRegistry";

const entity = (id: string, href: string): CoreEntity => ({ id, slug: id, kind: "tool", title: id, description: `${id} description`, href, keywords: ["extra"] });

afterEach(() => vi.unstubAllGlobals());

describe("search index loader", () => {
  it("shares one request between callers", async () => {
    const fetchMock = vi.fn(async () => Response.json([1, 2]));
    vi.stubGlobal("fetch", fetchMock);
    const load = createListLoader<number>("/list");
    expect(await Promise.all([load(), load()])).toEqual([[1, 2], [1, 2]]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the network fails", async () => { throw new TypeError("Failed to fetch"); }],
    ["the server returns an error", async () => new Response("", { status: 500 })],
    ["the body is not a list", async () => Response.json({ error: "nope" })],
  ])("rejects and can be retried when %s", async (_label, firstReply) => {
    vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(firstReply).mockImplementation(async () => Response.json([1])));
    const load = createListLoader<number>("/list");
    await expect(load()).rejects.toThrow();
    await expect(load()).resolves.toEqual([1]);
  });
});

describe("search route refs", () => {
  it("keeps only the fields and pages that recent activity can use", () => {
    const refs = getSearchRouteRefs([entity("a", "/tools/a"), entity("copy", "/tools/a"), entity("q", "/resources?q=a"), entity("f", "/tech-glossary#a"), entity("x", "https://example.com/")]);
    expect(refs).toEqual([{ id: "a", kind: "tool", title: "a", href: "/tools/a", description: "a description" }]);
  });
});

describe("search index routes", () => {
  it("serves every search entity unchanged", async () => {
    expect(await (await getIndex()).json()).toEqual(JSON.parse(JSON.stringify(await getUnifiedSearchEntities())));
  });

  it("resolves each page to the same entity as the full index", async () => {
    const entities = await getUnifiedSearchEntities();
    const refs = (await (await getRoutes()).json()) as { id: string; href: string }[];
    expect(refs.length).toBeGreaterThan(100);
    for (const ref of refs) expect(entities.find((item) => item.href === ref.href)?.id).toBe(ref.id);
  });
});

describe("root layout payload", () => {
  it("does not send the search index with every page", () => {
    const src = join(__dirname, "../../..");
    for (const file of ["app/layout.tsx", "components/layout/SiteFrame.tsx"]) {
      expect(readFileSync(join(src, file), "utf8")).not.toMatch(/getUnifiedSearchEntities|entities=/);
    }
  });
});
