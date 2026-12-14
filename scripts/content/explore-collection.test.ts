import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import categories from "../../src/data/category.json";
import { recordHash } from "./lib/canonical";
import { isFilesafeId } from "./lib/element-schema";

/**
 * Static guardrails for the Explore project collection. The behaviour of each project is
 * covered in a real browser by `npm run qa:explore-collection`.
 */
const root = path.resolve(process.cwd(), "content/explorer");
const COLLECTION = [
  { id: "javascript-code-quiz", prefix: "dq", storage: "darma.explore.js-code-quiz.v1" },
  { id: "personal-book-manager", prefix: "bk", storage: "darma.explore.book-manager.v1" },
  { id: "hangman-word-challenge", prefix: "hm", storage: "darma.explore.hangman.v1" },
  { id: "math-buddy-practice", prefix: "mb", storage: "darma.explore.math-buddy.v1" },
  { id: "daily-checklist-planner", prefix: "cl", storage: "darma.explore.daily-checklist.v1" },
  { id: "math-playground-explorer", prefix: "mp", storage: null },
] as const;

type Item = {
  id: string; title: string; description: string; shortDescription: string; html: string; css: string; js: string;
  tags: string[]; mainCategory: string[]; secondaryCategory: string[]; deleted: boolean; reviewed: boolean;
};

const manifest = JSON.parse(readFileSync(path.join(root, "manifest.json"), "utf8")) as {
  total: number;
  items: { id: string; filename: string; checksum: string; reviewed: boolean; deleted: boolean }[];
};
const catalog = JSON.parse(readFileSync(path.join(root, "catalog.json"), "utf8")) as { items: Item[] };

function readItem(id: string): Item {
  return JSON.parse(readFileSync(path.join(root, "items", `${id}.json`), "utf8")) as Item;
}

describe("explore collection registration", () => {
  it("lists each project once in the manifest and catalog with a valid checksum", () => {
    for (const { id } of COLLECTION) {
      const entries = manifest.items.filter((item) => item.id === id);
      expect(entries, id).toHaveLength(1);
      expect(entries[0].reviewed).toBe(true);
      expect(entries[0].deleted).toBe(false);
      expect(entries[0].checksum).toBe(recordHash(JSON.parse(readFileSync(path.join(root, "items", `${id}.json`), "utf8"))));
      expect(catalog.items.filter((item) => item.id === id), id).toHaveLength(1);
    }
    expect(manifest.total).toBe(manifest.items.length);
  });

  it("uses filesafe ids and does not collide with existing titles", () => {
    const titles = catalog.items.map((item) => item.title.trim().toLowerCase());
    for (const { id } of COLLECTION) {
      expect(isFilesafeId(id)).toBe(true);
      const item = readItem(id);
      expect(titles.filter((title) => title === item.title.trim().toLowerCase()), item.title).toHaveLength(1);
    }
  });

  it("uses categories that exist in the Explore taxonomy and has useful metadata", () => {
    const taxonomy = new Map(categories.categories.map((category) => [category.name, category.types]));
    for (const { id } of COLLECTION) {
      const item = readItem(id);
      expect(item.mainCategory).toHaveLength(1);
      expect(item.secondaryCategory).toHaveLength(1);
      expect(taxonomy.get(item.mainCategory[0]), id).toContain(item.secondaryCategory[0]);
      expect(item.tags.length).toBeGreaterThanOrEqual(4);
      expect(item.shortDescription.length).toBeGreaterThan(40);
      expect(item.shortDescription.length).toBeLessThanOrEqual(180);
      expect(item.description).toMatch(/Source and licence/);
    }
  });
});

describe("explore collection source standards", () => {
  for (const { id, prefix, storage } of COLLECTION) {
    const item = readItem(id);
    const all = [item.title, item.description, item.shortDescription, item.html, item.css, item.js].join("\n");

    it(`${id}: follows the house writing rules`, () => {
      expect(all).not.toMatch(/[–—]/); // no en or em dashes
      expect(item.js).not.toMatch(/^\s*(window\.)?console\./m); // quiz questions may mention console.log inside strings
      expect(item.js).not.toMatch(/\b(alert|confirm|prompt)\s*\(/);
    });

    it(`${id}: avoids unsafe patterns and third-party requests`, () => {
      expect(item.js).not.toMatch(/\beval\s*\(|new\s+Function\s*\(|\bFunction\s*\(/);
      expect(item.js).not.toMatch(/document\.write|\.innerHTML|\.outerHTML|insertAdjacentHTML/);
      expect(item.html).not.toMatch(/\son[a-z]+\s*=/i); // no inline handlers
      expect(item.html).not.toMatch(/<script|<iframe|<link|<img/i);
      expect(`${item.html}\n${item.css}\n${item.js}`).not.toMatch(/https?:\/\/|@import|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/);
    });

    it(`${id}: scopes styles and state to its own root`, () => {
      expect(item.html).toContain(`class="${prefix}"`);
      const css = item.css.replace(/\/\*[\s\S]*?\*\//g, "");
      const selectors = [...css.matchAll(/([^{}]+)\{/g)]
        .map((match) => match[1].trim())
        .filter((selector) => selector && !selector.startsWith("@") && !/^\d+%$/.test(selector))
        .flatMap((selector) => selector.split(/,(?![^(]*\))/))
        .map((selector) => selector.trim());
      const unscoped = selectors.filter((selector) => !new RegExp(`^(\\.${prefix}\\b|:where\\(\\.${prefix}\\)|html\\b|body\\b)`).test(selector));
      expect(unscoped).toEqual([]);
      expect(item.js.trimStart().startsWith("(function () {")).toBe(true);
    });

    it(`${id}: uses a namespaced, versioned storage key and tolerates blocked storage`, () => {
      if (!storage) {
        expect(item.js).not.toMatch(/localStorage|sessionStorage/);
        return;
      }
      expect(item.js).toContain(storage);
      expect(storage).toMatch(/^darma\.explore\.[a-z-]+\.v\d+$/);
      expect(item.js).toMatch(/try \{[\s\S]*localStorage[\s\S]*\} catch/);
      expect(item.js).toMatch(/JSON\.parse/);
    });

    it(`${id}: has a single labelled page heading and a main landmark`, () => {
      expect(item.html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(item.html).toMatch(/<main[^>]*aria-labelledby=/);
      expect(item.html).not.toMatch(/tabindex="[1-9]/);
    });

    it(`${id}: respects reduced motion and defines a visible focus style`, () => {
      expect(item.css).toContain("prefers-reduced-motion: reduce");
      expect(item.css).toContain(":focus-visible");
    });
  }
});
