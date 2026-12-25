import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { getEditorialPages } from "@/features/editorial/catalog";
import { getLearningPaths } from "@/features/learning-paths";
import { getResourceById, getResourceCatalog } from "@/features/resources";
import { getWaysOfWorking } from "@/features/ways-of-working";
import { getAtlasSearchEntities } from "@/features/search/lib/atlasSearchAdapter";
import { getTechCareers } from "@/features/tech-careers";
import { getGlossaryTerms } from "@/features/tech-glossary";
import { getPublicTools } from "@/features/tools/registry";
import { getTechnologies, getTechnologiesRelatedTo, TECHNOLOGY_CATEGORIES } from "./catalog";
import { highlightCode } from "./components/highlightCode";

const technologies = getTechnologies();
const slugs = new Set(technologies.map((item) => item.slug));
const editorial = getEditorialPages();
const duplicates = (values: string[]) => values.filter((value, index) => values.indexOf(value) !== index);
/** Reports every broken link at once, as "entry -> missing target". */
const missing = (pick: (item: (typeof technologies)[number]) => string[], valid: Set<string>) =>
  technologies.flatMap((item) => pick(item).filter((slug) => !valid.has(slug)).map((slug) => `${item.slug} -> ${slug}`));

describe("technology catalogue", () => {
  it("has no duplicate slugs, names, titles or summaries", () => {
    expect(duplicates(technologies.map((item) => item.slug))).toEqual([]);
    expect(duplicates(technologies.map((item) => item.name.toLowerCase()))).toEqual([]);
    expect(duplicates(technologies.map((item) => item.seo.title))).toEqual([]);
    expect(duplicates(technologies.map((item) => item.summary))).toEqual([]);
  });

  it("links only to entries that exist", () => {
    expect(missing((item) => item.worksWith, slugs)).toEqual([]);
    expect(missing((item) => item.alternatives.flatMap((entry) => entry.slug ?? []), slugs)).toEqual([]);
    expect(missing((item) => item.related.tools.map((entry) => entry.slug), new Set(getPublicTools().map((tool) => tool.id)))).toEqual([]);
    expect(missing((item) => item.related.paths, new Set(getLearningPaths().map((path) => path.slug)))).toEqual([]);
    expect(missing((item) => item.related.careers, new Set(getTechCareers().map((career) => career.slug)))).toEqual([]);
    expect(missing((item) => item.related.terms, new Set(getGlossaryTerms().map((term) => term.slug)))).toEqual([]);
    expect(missing((item) => item.related.editorial, new Set(editorial.map((page) => page.slug)))).toEqual([]);
  });

  it("does not link to itself or repeat a link", () => {
    for (const item of technologies) {
      const { tools, ...rest } = item.related;
      for (const list of [item.worksWith, tools.map((entry) => entry.slug), ...Object.values(rest)]) {
        expect(duplicates(list), item.slug).toEqual([]);
        expect(list, item.slug).not.toContain(item.slug);
      }
      expect(duplicates(item.references.map((entry) => entry.url)), item.slug).toEqual([]);
      expect(duplicates(item.examples.map((entry) => entry.id)), item.slug).toEqual([]);
    }
  });

  it("keeps review dates in a sensible order and gives at least one official source", () => {
    for (const item of technologies) {
      expect(item.publishedAt <= item.updatedAt, item.slug).toBe(true);
      expect(item.updatedAt <= item.review.nextReviewBy, item.slug).toBe(true);
      expect(item.review.lastReviewed < item.review.nextReviewBy, item.slug).toBe(true);
      expect(item.references.some((entry) => entry.type === "official" || entry.type === "standards"), item.slug).toBe(true);
      expect(item.review.status, `${item.slug} is a draft and must not be listed`).not.toBe("draft");
    }
  });

  it("uses only listed categories, and is in the sitemap and in search", async () => {
    const categories = new Set(TECHNOLOGY_CATEGORIES.map((item) => item.id));
    const urls = new Set((await sitemap()).map((entry) => new URL(entry.url).pathname));
    const found = new Set(getAtlasSearchEntities().map((entry) => entry.href));
    expect(urls.has("/technologies")).toBe(true);
    for (const item of technologies) {
      expect(categories.has(item.category), item.slug).toBe(true);
      expect(urls.has(`/technologies/${item.slug}`), item.slug).toBe(true);
      expect(found.has(`/technologies/${item.slug}`), item.slug).toBe(true);
    }
  });

  it("is linked back from careers, paths, terms and guides", () => {
    for (const key of ["careers", "paths", "terms", "editorial"] as const) {
      for (const item of technologies) for (const slug of item.related[key]) expect(getTechnologiesRelatedTo(key, slug)).toContain(item);
    }
  });
});

describe("editorial pages", () => {
  it("link only to technologies that exist", () => {
    expect(editorial.flatMap((page) => page.relatedTechnologySlugs.filter((slug) => !slugs.has(slug)).map((slug) => `${page.slug} -> ${slug}`))).toEqual([]);
  });

  it("give every comparison row one value for each column", () => {
    for (const page of editorial) for (const row of page.comparisonTable?.rows ?? []) expect(row.values.length, `${page.slug}: ${row.label}`).toBe(page.comparisonTable!.columns.length);
  });
});

describe("resource links", () => {
  it("point to records visitors can see, so archiving one never silently removes a source", () => {
    const owners: Array<[string, string[]]> = [
      ...editorial.map((page): [string, string[]] => [page.slug, page.resourceIds]),
      ...getTechCareers().map((career): [string, string[]] => [career.slug, career.resourceIds]),
      ...getWaysOfWorking().map((way): [string, string[]] => [way.slug, way.resourceIds]),
      ...getLearningPaths().map((path): [string, string[]] => [path.slug, path.stages.flatMap((stage) => stage.resourceIds)]),
    ];
    expect(owners.flatMap(([owner, ids]) => ids.filter((id) => !getResourceById(id)).map((id) => `${owner} -> ${id}`))).toEqual([]);
  });

  it("have a real description, not generated filler", () => {
    expect(getResourceCatalog().filter((resource) => resource.summary.includes("Use it as a starting point when you need")).map((resource) => resource.id)).toEqual([]);
  });
});

describe("content style", () => {
  it("keeps code marks out of text used in titles, cards and search results", () => {
    for (const item of technologies) expect([item.name, item.kind, item.summary, item.seo.title, ...item.useCases, ...item.faqs.map((entry) => entry.question)].join(" "), item.slug).not.toContain("`");
  });

  it("uses no long dashes in technology or editorial content", () => {
    const folder = join(__dirname, "content");
    const files = [...readdirSync(folder).map((file) => join(folder, file)), join(__dirname, "../editorial/editorial-pages.json"), join(__dirname, "../tech-glossary/tech-glossary.json")];
    expect(files.filter((file) => readFileSync(file, "utf8").includes("\u2014"))).toEqual([]);
  });
});

describe("highlightCode", () => {
  it("never changes the code it colours", () => {
    for (const item of technologies) for (const example of item.examples) {
      expect(highlightCode(example.code, example.language).map((token) => token.text).join(""), `${item.slug}/${example.id}`).toBe(example.code);
    }
  });

  it("does not treat a hash inside a string as a comment", () => {
    expect(highlightCode('colour = "#fff"  # white', "python").map((token) => token.type)).toEqual(["plain", "string", "plain", "comment"]);
  });
});
