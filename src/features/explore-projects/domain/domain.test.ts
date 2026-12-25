import { describe, expect, it } from "vitest";

import type { Element } from "@/features/elements/domain/element";
import { bundledToEntry, managedToEntry, parseManagementQuery, queryEntries } from "../server/managementList";
import { ASSET_LIMITS, checkAsset, normalizeAssetPath } from "./assets";
import { bundledToDraft } from "./bundledToDraft";
import { hasBlockingIssue, reviewProject, type ReviewInput } from "./review";
import { projectCreateSchema } from "./schemas";
import { EMPTY_ATTRIBUTION, EMPTY_METADATA, EMPTY_SOURCE } from "./types";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const text = (value: string) => new TextEncoder().encode(value);

const ready: ReviewInput = {
  title: "Menu",
  slug: "menu",
  metadata: { ...EMPTY_METADATA, shortDescription: "A menu.", mainCategory: ["ui-elements"] },
  source: { ...EMPTY_SOURCE, html: "<nav></nav>" },
  assets: [],
};
const errors = (input: ReviewInput) => reviewProject(input).filter((issue) => issue.severity === "error").map((issue) => issue.message);

describe("asset rules", () => {
  it.each(["../secret.png", "a/../../b.png", "/etc/a.png", "C:\\a.png", "a\\b.png", "a//b.png", ".env", "a/.git/b.js", "a\u0000.png", "a%2e%2e/b.png", "index.html", ""])("rejects the path %j", (path) => {
    expect(normalizeAssetPath(path)).toBeNull();
  });

  it("keeps ordinary paths, including Arabic names and spaces", () => {
    expect(normalizeAssetPath("./images/my logo.png")).toBe("images/my logo.png");
    expect(normalizeAssetPath("صور/شعار.png")).toBe("صور/شعار.png");
  });

  it("checks contents as well as names", () => {
    expect(checkAsset("a.png", PNG)).toEqual({ ok: true, path: "a.png", mimeType: "image/png" });
    expect(checkAsset("a.png", text("<script>alert(1)</script>")).ok).toBe(false);
    expect(checkAsset("a.js", PNG.slice().fill(0)).ok).toBe(false);
    for (const name of ["run.exe", "run.sh", "page.html", "shell.php", "noextension", "a.constructor"]) {
      expect(checkAsset(name, text("x")).ok, name).toBe(false);
    }
    expect(checkAsset("big.txt", new Uint8Array(ASSET_LIMITS.maxFileBytes + 1).fill(65)).ok).toBe(false);
  });
});

describe("publishing rules", () => {
  it("accepts a complete project", () => expect(reviewProject(ready)).toEqual([]));

  it("needs a description, a category and some code", () => {
    expect(errors({ ...ready, metadata: EMPTY_METADATA, source: EMPTY_SOURCE })).toHaveLength(3);
    expect(errors({ ...ready, title: " ", slug: "" })).toHaveLength(2);
  });

  it("needs credits for third-party code, and confirmation when the licence is unclear", () => {
    const withCredit = (change: object) => ({ ...ready, metadata: { ...ready.metadata, attribution: { ...EMPTY_ATTRIBUTION, origin: "third-party" as const, ...change } } });
    expect(errors(withCredit({}))).toHaveLength(3);
    const credit = { sourceUrl: "https://codepen.io/a/pen/b", author: "a" };
    expect(errors(withCredit({ ...credit, license: "MIT" }))).toEqual([]);
    expect(errors(withCredit({ ...credit, license: "unknown" }))).toHaveLength(1);
    expect(errors(withCredit({ ...credit, license: "unknown", rightsConfirmed: true }))).toEqual([]);
  });

  it("reports missing files, blocked hosts and projects that need building", () => {
    const review = (html: string, css = "") => reviewProject({ ...ready, source: { ...EMPTY_SOURCE, html, css } });
    expect(review('<img src="a.png">')[0]).toMatchObject({ severity: "warning", area: "assets" });
    expect(reviewProject({ ...ready, source: { ...EMPTY_SOURCE, html: '<img src="my%20logo.png?v=1">' }, assets: [{ path: "my logo.png", mimeType: "image/png", size: 1, sha256: "x" }] })).toEqual([]);
    expect(review('<script src="https://evil.example/x.js"></script>')[0].message).toContain("blocked");
    expect(review('<script src="https://cdn.jsdelivr.net/npm/x"></script>')).toEqual([]);
    expect(review("<p>", "a{background:url(http://a.example/b.png)}")[0].message).toContain("https");
    expect(hasBlockingIssue(review('<script type="module" src="/src/main.tsx"></script>'))).toBe(true);
    expect(review('<!-- <img src="old.png"> --><a href="other">link</a>')).toEqual([]);
  });

  it("rejects a thumbnail that is missing or is not an image", () => {
    expect(errors({ ...ready, metadata: { ...ready.metadata, thumbnail: "gone.png" } })).toHaveLength(1);
  });
});

describe("request validation", () => {
  const input = { title: "Menu", slug: "", metadata: EMPTY_METADATA, source: EMPTY_SOURCE };
  const valid = (change: object) => projectCreateSchema.safeParse({ ...input, ...change }).success;

  it("allows an incomplete draft but not unsafe or unknown values", () => {
    expect(valid({})).toBe(true);
    expect(valid({ title: "قائمة تفاعلية" })).toBe(true);
    expect(valid({ title: " " })).toBe(false);
    expect(valid({ status: "published" })).toBe(false);
    for (const slug of ["Upper", "a b", "../x", "-a", "a--b", "عربي"]) expect(valid({ slug }), slug).toBe(false);
    expect(valid({ metadata: { ...EMPTY_METADATA, mainCategory: ["made-up"] } })).toBe(false);
    expect(valid({ metadata: { ...EMPTY_METADATA, attribution: { ...EMPTY_ATTRIBUTION, sourceUrl: "javascript:alert(1)" } } })).toBe(false);
    expect(valid({ source: { ...EMPTY_SOURCE, js: "x".repeat(1024 * 1024 + 1) } })).toBe(false);
  });
});

const element = (change: Partial<Element> = {}): Element => ({
  id: "b1", slug: "bundled", title: "Bundled", description: "", shortDescription: "", html: "<p>", css: "", js: null,
  tags: [], mainCategory: [], secondaryCategory: [], deleted: false, reviewed: true,
  createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01"), ...change,
});

describe("management list", () => {
  const managed = managedToEntry({ id: "m1", slug: "arabic", title: "قائمة", status: "draft", metadata: { ...EMPTY_METADATA, tags: ["menu"], technologies: ["Canvas"], difficulty: "beginner" }, hasUnpublishedChanges: true, updatedAt: new Date("2026-02-01"), version: 3 });
  const entries = [managed, bundledToEntry(element()), bundledToEntry(element({ id: "b2", slug: null, reviewed: false })), bundledToEntry(element({ id: "b3", deleted: true }))];
  const ids = (query: string) => queryEntries(entries, parseManagementQuery(new URLSearchParams(query))).items.map((entry) => entry.id);

  it("shows every source with a truthful status", () => {
    expect(entries.map((entry) => entry.status)).toEqual(["draft", "published", "pending", "archived"]);
    expect(managed.publicPath).toBeNull();
    expect(ids("")[0]).toBe("m1");
  });

  it("filters and searches", () => {
    expect(ids("source=managed")).toEqual(["m1"]);
    expect(ids("status=pending")).toEqual(["b2"]);
    expect(ids("technology=Canvas&difficulty=beginner")).toEqual(["m1"]);
    expect(ids(`q=${encodeURIComponent("قائمة")}`)).toEqual(["m1"]);
    expect(ids("q=MENU")).toEqual(["m1"]);
    expect(ids("status=nonsense&page=-4")).toHaveLength(4);
    expect(ids("q=nothing")).toEqual([]);
  });
});

describe("duplicating a bundled project", () => {
  it("carries a credit across and asks for the licence", () => {
    const draft = bundledToDraft(element({ description: 'Adapted from <a href="https://github.com/a/b">b</a> under the MIT license', mainCategory: ["games", "not-listed"] }));
    expect(draft.metadata.attribution).toMatchObject({ origin: "third-party", sourceUrl: "https://github.com/a/b", license: "unknown", rightsConfirmed: false });
    expect(draft.metadata.mainCategory).toEqual(["games"]);
    expect(projectCreateSchema.safeParse(draft).success).toBe(true);
  });
});
