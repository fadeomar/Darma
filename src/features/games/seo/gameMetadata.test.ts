import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { getGameBySlug, getGames } from "../registry";
import { TUNING } from "../playables/bridge-master/bridgeMasterEngine";
import { buildGameJsonLd, buildGameMetadata } from "./gameMetadata";
import { getGameSeoContent } from "./gameSeoContent";

const game = getGameBySlug("bridge-master")!;
const content = getGameSeoContent("bridge-master")!;

describe("Bridge Master search metadata", () => {
  it("has a unique title and a description that fits a search result", () => {
    expect(getGames().filter((other) => other.seoTitle === game.seoTitle)).toHaveLength(1);
    expect(game.seoTitle.length).toBeLessThanOrEqual(60);
    expect(game.seoDescription.length).toBeLessThanOrEqual(160);
  });

  it("shares a real image through absolute URLs", () => {
    const metadata = buildGameMetadata(game);
    expect(metadata.alternates?.canonical).toBe("/games/bridge-master");
    expect(metadata.openGraph?.images).toEqual([
      expect.objectContaining({ url: expect.stringMatching(/^https?:\/\/.+\/games\/bridge-master\/social\.jpg$/), width: 1200, height: 630 }),
    ]);
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
    expect(existsSync(join(process.cwd(), "public", content.socialImage.src))).toBe(true);
  });

  it("describes the game without invented ratings", () => {
    const jsonLd = buildGameJsonLd(game)!;
    expect(jsonLd["@graph"][0]).toMatchObject({ "@type": ["VideoGame", "WebApplication"], name: "Bridge Master", isAccessibleForFree: true });
    expect(JSON.stringify(jsonLd)).not.toMatch(/aggregateRating|ratingValue|review/i);
  });

  it("states the score at which difficulty really stops rising", () => {
    expect(JSON.stringify(content.guide)).toContain(`until you reach ${TUNING.rampScore} points`);
  });

  it("dates its sitemap entry from the content, not the original catalogue", async () => {
    const entry = (await sitemap()).find((item) => item.url.endsWith("/games/bridge-master"));
    expect(entry?.lastModified).toBe(content.updatedAt);
  });

  it("leaves games without their own content unchanged", () => {
    const snake = getGameBySlug("snake")!;
    expect(buildGameJsonLd(snake)).toBeNull();
    expect(buildGameMetadata(snake).twitter).toMatchObject({ card: "summary" });
  });
});
