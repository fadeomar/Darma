import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { getToolRegistry } from "@/features/tools/registry";
import { getAtlasSearchEntities } from "@/features/search/lib/atlasSearchAdapter";
import { ALL_RESOURCES, RESOURCE_CATALOG } from "./catalog";
import { getArchivedResourceViews, RESOURCE_PRESERVATION, resourcePreservationSchema } from "./preservation";
import { parseSavedResourceIds, resolveSavedResources, safeExternalHref } from "./lib/savedResources";
import { classifyLink, needsCheck } from "../../../scripts/resources/lib/link-evidence.mjs";

const all = new Map(ALL_RESOURCES.map((resource) => [resource.id, resource]));
const live = new Set(RESOURCE_CATALOG.map((resource) => resource.id));
const views = getArchivedResourceViews();

describe("resource preservation records", () => {
  it("has one record for every archived resource", () => {
    const recorded = new Set(RESOURCE_PRESERVATION.map((entry) => entry.resourceId));
    expect(recorded.size).toBe(RESOURCE_PRESERVATION.length);
    expect(ALL_RESOURCES.filter((resource) => resource.review.status === "archived" && !recorded.has(resource.id)).map((resource) => resource.id)).toEqual([]);
  });

  it("matches the catalogue state of each resource", () => {
    for (const entry of RESOURCE_PRESERVATION) {
      const resource = all.get(entry.resourceId);
      expect(resource, entry.resourceId).toBeDefined();
      if (entry.decision === "restored") {
        expect(live.has(entry.resourceId), entry.resourceId).toBe(true);
        expect(resource?.url).toBe(entry.restoredUrl);
        expect(resource?.url).not.toBe(entry.originalUrl);
      } else {
        expect(resource?.review.status, entry.resourceId).toBe("archived");
        expect(resource?.url).toBe(entry.originalUrl);
        expect(entry.alternatives.length, entry.resourceId).toBeGreaterThan(0);
      }
    }
  });

  it("names the decision after the strongest alternative, so partial cover is never called a replacement", () => {
    for (const entry of RESOURCE_PRESERVATION.filter((item) => item.decision !== "restored")) {
      const coverage = new Set(entry.alternatives.map((item) => item.coverage));
      const expected = coverage.has("same-project") ? "successor" : coverage.has("equivalent") ? "alternative" : "partial-alternative";
      expect(entry.decision, entry.resourceId).toBe(expected);
      for (const item of entry.alternatives) if (item.coverage === "partial") expect(item.note, entry.resourceId).toBeTruthy();
    }
  });

  it("points only at live resources and real Darma tools", () => {
    const tools = new Map(getToolRegistry().list().map((tool) => [tool.id, tool]));
    for (const entry of RESOURCE_PRESERVATION) for (const item of entry.alternatives) {
      if (item.kind === "catalog") expect(live.has(item.resourceId), `${entry.resourceId} -> ${item.resourceId}`).toBe(true);
      if (item.kind === "darma-tool") {
        expect(tools.has(item.toolId), `${entry.resourceId} -> ${item.toolId}`).toBe(true);
        expect(existsSync(resolve(process.cwd(), `src/app/tools/${item.toolId}/page.tsx`)), item.toolId).toBe(true);
      }
    }
  });

  it("does not allow copying when a repository states no licence", () => {
    for (const { upstream, resourceId } of RESOURCE_PRESERVATION) if (upstream) expect(upstream.redistribution, resourceId).toBe(upstream.license ? "permitted" : "not-granted");
  });

  it("rejects unsafe addresses", () => {
    const [first] = RESOURCE_PRESERVATION;
    for (const originalUrl of ["javascript:alert(1)", "http://example.org", "https://user:pass@example.org"]) {
      expect(resourcePreservationSchema.safeParse([{ ...first, originalUrl }]).success).toBe(false);
    }
  });
});

describe("archived resources stay out of discovery", () => {
  it("are missing from the public catalogue and search", () => {
    const searchIds = new Set(getAtlasSearchEntities().map((entity) => entity.id));
    for (const view of views) {
      expect(live.has(view.id), view.id).toBe(false);
      expect(searchIds.has(`atlas-resource-${view.id}`), view.id).toBe(false);
    }
  });
});

describe("resolveSavedResources", () => {
  it("finds every resource a visitor could have saved, archived or not", () => {
    const result = resolveSavedResources([...all.keys()], RESOURCE_CATALOG, views);
    expect(result.unknownIds).toEqual([]);
    expect(result.live.length + result.archived.length).toBe(ALL_RESOURCES.length);
  });

  it("never offers the dead address as a link", () => {
    for (const view of views) {
      expect(view.reason).not.toBe("");
      for (const alternative of view.alternatives) {
        expect(alternative.href).not.toBe(view.originalUrl);
        if (alternative.external) expect(safeExternalHref(alternative.href), view.id).not.toBeNull();
        else expect(alternative.href).toMatch(/^\/tools\//);
      }
    }
  });

  it("reports unknown ids instead of dropping them, and ignores repeats", () => {
    const result = resolveSavedResources(["gone", "a", "a", "old"], [{ id: "a" }], [{ id: "old", name: "Old", originalUrl: "x", reason: "Gone", alternatives: [] }]);
    expect(result.live).toEqual([{ id: "a" }]);
    expect(result.archived.map((item) => item.id)).toEqual(["old"]);
    expect(result.unknownIds).toEqual(["gone"]);
  });
});

describe("saved list and link safety", () => {
  it("survives malformed storage", () => {
    for (const stored of [null, "", "{", "null", "{\"a\":1}", "42"]) expect(parseSavedResourceIds(stored)).toEqual([]);
    expect(parseSavedResourceIds('["a",1,null,"","a","b"]')).toEqual(["a", "b"]);
  });

  it("links only to plain HTTPS addresses", () => {
    expect(safeExternalHref("https://example.org/a?b=1")).toBe("https://example.org/a?b=1");
    for (const value of ["http://example.org", "javascript:alert(1)", "data:text/html,x", "https://user:pass@example.org", "not a url", undefined]) expect(safeExternalHref(value)).toBeNull();
  });
});

describe("link evidence", () => {
  const url = "https://example.org";
  it("does not treat a temporary failure as a dead link", () => {
    for (const status of [null, 500, 503, 521]) expect(classifyLink({ url, status })).toBe("unreachable");
    for (const status of [401, 403, 429]) expect(classifyLink({ url, status })).toBe("blocked");
    expect(classifyLink({ url, status: 404 })).toBe("broken");
  });

  it("spots parked domains that answer 200", () => {
    expect(classifyLink({ url, status: 200, finalUrl: url, body: '<script>window.onload=function(){window.location.href="/lander"}</script>' })).toBe("parked");
    expect(classifyLink({ url, status: 200, finalUrl: "https://forsale.godaddy.com/forsale/x", body: "" })).toBe("parked");
  });

  it("separates redirects and certificate errors from working links", () => {
    expect(classifyLink({ url, status: 200, finalUrl: "https://www.example.org/" })).toBe("ok");
    expect(classifyLink({ url, status: 200, finalUrl: "https://other.example/" })).toBe("redirected");
    expect(classifyLink({ url, status: null, error: "ERR_TLS_CERT_ALTNAME_INVALID" })).toBe("insecure");
  });

  it("reuses settled results and retries unsettled ones", () => {
    const now = Date.parse("2026-12-25T00:00:00Z");
    const entry = { url, checkedAt: "2026-12-20T00:00:00Z" };
    expect(needsCheck({ ...entry, result: "ok" }, url, now, 30)).toBe(false);
    expect(needsCheck({ ...entry, result: "ok" }, url, now, 2)).toBe(true);
    expect(needsCheck({ ...entry, result: "unreachable" }, url, now, 30)).toBe(true);
    expect(needsCheck({ ...entry, result: "ok" }, `${url}/new`, now, 30)).toBe(true);
  });
});

describe("resource reviews", () => {
  it("cover every resource that is still listed and was not checked before", () => {
    const missing = RESOURCE_CATALOG.filter((resource) => resource.review.status === "review-needed" && !resource.review.notes).map((resource) => resource.id);
    expect(missing).toEqual([]);
  });

  it("give each checked resource a full description, a level and an audience", () => {
    for (const resource of RESOURCE_CATALOG.filter((item) => item.review.status === "source-checked")) {
      expect(resource.summary.length, resource.id).toBeGreaterThan(60);
      expect(resource.levels.length, resource.id).toBeGreaterThan(0);
      expect(resource.audiences?.length, resource.id).toBeGreaterThan(0);
      expect(resource.review.lastChecked, resource.id).not.toBeNull();
    }
    const summaries = RESOURCE_CATALOG.map((resource) => resource.summary);
    expect(summaries.filter((text, index) => summaries.indexOf(text) !== index)).toEqual([]);
  });

  it("send people only to Darma tools that exist", () => {
    for (const { id, related } of RESOURCE_CATALOG) if (related?.href.startsWith("/tools/")) expect(existsSync(resolve(process.cwd(), `src/app${related.href.split("#")[0]}/page.tsx`)), id).toBe(true);
  });
});
