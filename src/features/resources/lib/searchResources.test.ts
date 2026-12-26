import { describe, expect, it } from "vitest";
import { RESOURCE_CATALOG } from "../catalog";
import { scoreResource, searchWords, toExplorerResource } from "./searchResources";

const find = (query: string) => RESOURCE_CATALOG.map((resource) => ({ id: resource.id, score: scoreResource(resource, query) })).filter((item) => item.score >= 0).sort((a, b) => b.score - a.score).map((item) => item.id);

describe("resource search", () => {
  it("treats British and American spellings alike", () => {
    expect(find("colour contrast")).toEqual(find("color contrast"));
    expect(find("colour contrast")).toContain("webaim-org");
  });

  it("ignores small words and simple plurals", () => {
    expect(find("icons for the web")).toEqual(find("icon web"));
    expect(find("placeholder images")).toContain("placehold-co");
  });

  it("finds a resource by publisher or licence, and needs every word to match", () => {
    expect(find("thomas park")).toEqual(expect.arrayContaining(["flexboxfroggy-com", "cssgridgarden-com"]));
    expect(find("contrast zzzz")).toEqual([]);
  });

  it("understands price and learning words", () => {
    expect(find("free icons")).toEqual(expect.arrayContaining(["heroicons-com", "feathericons-com", "ionic-io"]));
    expect(find("learn css grid")).toContain("cssgridgarden-com");
  });

  it("keeps names with symbols", () => {
    expect(searchWords("Anime.js and HTTP/3")).toEqual(["anime.js", "and", "http/3"]);
    expect(find("anime.js")[0]).toBe("animejs-com");
  });

  it("sends the browser no notes, source lists or remote icon addresses", () => {
    const text = JSON.stringify(RESOURCE_CATALOG.map(toExplorerResource));
    expect(text).not.toMatch(/logoUrl|faviconUrl|originalUrls|"notes"/);
  });
});
