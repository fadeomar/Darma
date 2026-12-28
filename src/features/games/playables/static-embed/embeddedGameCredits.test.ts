import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getGameBySlug } from "@/features/games/registry";

const games = readdirSync(resolve(process.cwd(), "public/darma-games"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe("embedded open-source games", () => {
  it.each(games)("%s names its authors and links the licence it ships with", (slug) => {
    const credits = getGameBySlug(slug)?.credits;
    expect(credits?.author).toBeTruthy();
    expect(credits?.license).toBeTruthy();
    expect(credits?.integrationNote).toMatch(/not by Darma/i);
    expect(credits?.licenseUrl).toMatch(new RegExp(`^/darma-games/${slug}/`));
    expect(existsSync(resolve(process.cwd(), "public", credits!.licenseUrl!.slice(1)))).toBe(true);
  });
});
