import { describe, expect, it } from "vitest";
import { getPublicTools, getToolRegistry } from "./index";
import { isPublicReadyTool } from "../domain/publication";
import { buildToolMetadata } from "../seo/toolMetadata";
import { InMemoryToolRegistry } from "../infra/inMemory/toolRegistry.memory";

describe("tool publication and discovery", () => {
  it("exposes all and only fully ready public tools", () => {
    const all = getToolRegistry().list();
    const publicTools = all.filter((tool) => tool.visibility === "public");
    expect(publicTools.every(isPublicReadyTool)).toBe(true);
    expect(getPublicTools()).toEqual(publicTools);
    expect(new Set(publicTools.map((tool) => tool.href)).size).toBe(publicTools.length);
    expect(getToolRegistry().search({})).toEqual(publicTools);
  });

  it("does not expose an unfinished or unlisted tool in discovery or indexing", () => {
    const tool = getPublicTools()[0];
    const unfinished = { ...tool, status: "in_progress" as const, completion: 80 };
    const unlisted = { ...tool, visibility: "unlisted" as const };
    const partial = { ...tool, completion: 99 };
    for (const candidate of [unfinished, unlisted, partial]) {
      expect(isPublicReadyTool(candidate)).toBe(false);
      expect(buildToolMetadata(candidate).robots).toMatchObject({ index: false, follow: true, googleBot: { index: false } });
      expect(new InMemoryToolRegistry([candidate]).search({})).toEqual([]);
    }
    expect(buildToolMetadata(tool).robots).toBeUndefined();
  });
});
