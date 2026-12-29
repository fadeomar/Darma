import type { MetadataRoute } from "next";
import { getPublicTools } from "@/features/tools";
import { absoluteUrl } from "@/features/tools/seo";
import toolLastModified from "@/features/tools/seo/toolLastModified.json";
import { getGames, getGameSeoContent } from "@/features/games";
import { getLearningPaths } from "@/features/learning-paths";
import { getTechCareers } from "@/features/tech-careers";
import { getWaysOfWorking } from "@/features/ways-of-working";
import { getEditorialPages, getResourceHubs } from "@/features/editorial";
import { CSS_LOADERS_PATH, getLoaderHubPath, LOADER_HUB_SLUGS } from "@/app/tools/css-loaders/loader-hubs";
import { coreDiscoverySitemapEntries } from "@/core";
import { getTechnologies } from "@/features/technologies";
import { getUnifiedSearchEntities } from "@/features/search/lib/unifiedSearchRegistry";

const ORIGINAL_CONTENT_DATE = new Date("2026-07-22T00:00:00.000Z");
const ATLAS_DATE = new Date("2026-07-29T00:00:00.000Z");
/** Newest date recorded in the content itself, so the listing pages never claim a change that did not happen. */
const latest = (dates: string[]) => new Date(Math.max(...dates.map((date) => new Date(date).getTime())));
const TECHNOLOGY_DATE = latest(getTechnologies().map((item) => item.updatedAt));
const editorialDate = (kind: "guide" | "comparison") => latest(getEditorialPages().filter((page) => page.kind === kind).map((page) => page.updatedAt));

/** The tools list changes when a tool is added or its page is updated. */
const TOOLS_DATE = latest(getPublicTools().flatMap((tool) => (toolLastModified as Record<string, string>)[tool.id] ?? []));

const GLOSSARY_DATE = new Date("2026-12-24T00:00:00.000Z");

const STATIC_ROUTES: Array<{ route: string; modified: Date; priority: number; frequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
  { route: "/", modified: ATLAS_DATE, priority: 1, frequency: "weekly" },
  { route: "/tools", modified: TOOLS_DATE, priority: 0.9, frequency: "weekly" },
  { route: "/tools/pdf-center", modified: new Date("2026-12-26T00:00:00.000Z"), priority: 0.85, frequency: "monthly" },
  { route: "/games", modified: ORIGINAL_CONTENT_DATE, priority: 0.8, frequency: "monthly" },
  { route: "/workflows", modified: ORIGINAL_CONTENT_DATE, priority: 0.8, frequency: "monthly" },
  { route: "/collections", modified: ORIGINAL_CONTENT_DATE, priority: 0.7, frequency: "monthly" },
  { route: "/explore", modified: ORIGINAL_CONTENT_DATE, priority: 0.8, frequency: "weekly" },
  { route: "/categories", modified: ORIGINAL_CONTENT_DATE, priority: 0.7, frequency: "monthly" },
  { route: "/tech-atlas", modified: TECHNOLOGY_DATE, priority: 0.95, frequency: "weekly" },
  { route: "/technologies", modified: TECHNOLOGY_DATE, priority: 0.9, frequency: "monthly" },
  { route: "/resources", modified: ATLAS_DATE, priority: 0.9, frequency: "weekly" },
  { route: "/learning-paths", modified: ATLAS_DATE, priority: 0.9, frequency: "monthly" },
  { route: "/tech-careers", modified: ATLAS_DATE, priority: 0.85, frequency: "monthly" },
  { route: "/career-pathfinder", modified: ATLAS_DATE, priority: 0.85, frequency: "monthly" },
  { route: "/ways-of-working", modified: ATLAS_DATE, priority: 0.85, frequency: "monthly" },
  { route: "/tech-teams", modified: ATLAS_DATE, priority: 0.75, frequency: "monthly" },
  { route: "/tech-glossary", modified: GLOSSARY_DATE, priority: 0.8, frequency: "monthly" },
  { route: "/guides", modified: editorialDate("guide"), priority: 0.95, frequency: "weekly" },
  { route: "/comparisons", modified: editorialDate("comparison"), priority: 0.9, frequency: "weekly" },
  { route: "/editorial-policy", modified: ATLAS_DATE, priority: 0.6, frequency: "yearly" },
  { route: "/contribute", modified: ATLAS_DATE, priority: 0.6, frequency: "monthly" },
  { route: "/about", modified: ATLAS_DATE, priority: 0.8, frequency: "monthly" },
];

// Publishing refreshes this at once; the interval covers other deployments.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((item) => ({ url: absoluteUrl(item.route), lastModified: item.modified, changeFrequency: item.frequency, priority: item.priority }));
  const toolEntries: MetadataRoute.Sitemap = getPublicTools().map((tool) => ({
    url: absoluteUrl(tool.href),
    lastModified: (toolLastModified as Record<string, string>)[tool.id] ?? tool.updatedAt ?? tool.createdAt,
    changeFrequency: "monthly",
    priority: tool.featured ? 0.8 : 0.7,
  }));
  const gameEntries: MetadataRoute.Sitemap = getGames().map((game) => ({ url: absoluteUrl(game.href), lastModified: getGameSeoContent(game.slug)?.updatedAt ?? ORIGINAL_CONTENT_DATE, changeFrequency: "monthly", priority: 0.7 }));
  const pathEntries: MetadataRoute.Sitemap = getLearningPaths().map((path) => ({ url: absoluteUrl(`/learning-paths/${path.slug}`), lastModified: ATLAS_DATE, changeFrequency: "monthly", priority: path.featured ? 0.85 : 0.75 }));
  const careerEntries: MetadataRoute.Sitemap = getTechCareers().map((career) => ({ url: absoluteUrl(`/tech-careers/${career.slug}`), lastModified: ATLAS_DATE, changeFrequency: "monthly", priority: career.featured ? 0.8 : 0.7 }));
  const wayEntries: MetadataRoute.Sitemap = getWaysOfWorking().map((way) => ({ url: absoluteUrl(`/ways-of-working/${way.slug}`), lastModified: ATLAS_DATE, changeFrequency: "monthly", priority: way.featured ? 0.8 : 0.7 }));
  const technologyEntries: MetadataRoute.Sitemap = getTechnologies().map((item) => ({ url: absoluteUrl(`/technologies/${item.slug}`), lastModified: new Date(item.updatedAt), changeFrequency: "monthly", priority: item.featured ? 0.85 : 0.75 }));
  const editorialEntries: MetadataRoute.Sitemap = getEditorialPages().map((page) => ({ url: absoluteUrl(`/${page.kind === "guide" ? "guides" : "comparisons"}/${page.slug}`), lastModified: new Date(page.updatedAt), changeFrequency: "monthly", priority: page.featured ? 0.9 : 0.8 }));
  const resourceHubEntries: MetadataRoute.Sitemap = getResourceHubs().map((hub) => ({ url: absoluteUrl(`/resources/${hub.slug}`), lastModified: new Date(hub.updatedAt), changeFrequency: "monthly", priority: 0.85 }));
  /*
   * The loader gallery is a flagship entry point and its category hubs are real
   * routes, so they are listed here rather than left to be discovered through
   * the client-side gallery. The main page also arrives via the tool registry;
   * the URL map below keeps the higher-priority entry and drops the duplicate.
   */
  const loaderEntries: MetadataRoute.Sitemap = [
    { url: absoluteUrl(CSS_LOADERS_PATH), lastModified: toolLastModified["css-loaders"], changeFrequency: "weekly", priority: 0.9 },
    ...LOADER_HUB_SLUGS.map((slug) => ({ url: absoluteUrl(getLoaderHubPath(slug)), lastModified: ORIGINAL_CONTENT_DATE, changeFrequency: "monthly" as const, priority: 0.75 })),
  ];

  /*
   * Workflows and Explore projects come from the unified discovery registry,
   * which only carries public entities: pending and deleted Explorer records
   * never reach it, so they can never reach the sitemap either.
   */
  const discoveryEntries: MetadataRoute.Sitemap = coreDiscoverySitemapEntries(
    await getUnifiedSearchEntities(),
    ["project", "workflow"],
    ORIGINAL_CONTENT_DATE,
  ).map((entry) => ({ ...entry, url: absoluteUrl(entry.url) }));

  const byUrl = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of [...staticEntries, ...toolEntries, ...gameEntries, ...pathEntries, ...careerEntries, ...wayEntries, ...technologyEntries, ...editorialEntries, ...resourceHubEntries, ...loaderEntries, ...discoveryEntries]) {
    const existing = byUrl.get(entry.url);
    if (!existing) {
      byUrl.set(entry.url, entry);
      continue;
    }
    const preferred = (entry.priority ?? 0) > (existing.priority ?? 0) ? entry : existing;
    const time = (value: string | Date | undefined) => value ? new Date(value).getTime() : -Infinity;
    byUrl.set(entry.url, {
      ...preferred,
      lastModified: time(entry.lastModified) > time(existing.lastModified) ? entry.lastModified : existing.lastModified,
    });
  }
  return [...byUrl.values()];
}
