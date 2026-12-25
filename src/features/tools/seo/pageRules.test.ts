import { describe, expect, it } from "vitest";

import { blockedByRobots, checkPage, checkSite, internalTarget, parsePage, sitemapPaths } from "../../../../scripts/seo/lib/page-rules.mjs";

const ORIGIN = "https://example.org";
const html = (changes: Record<string, string> = {}, body = "") => {
  const parts = {
    title: "<title>Sample page | Example</title>",
    description: '<meta name="description" content="A sample description that is long enough to be useful to a reader."/>',
    canonical: '<link rel="canonical" href="https://example.org/sample"/>',
    robots: '<meta name="robots" content="index, follow"/>',
    image: '<meta property="og:image" content="https://example.org/share.png"/>',
    h1: "<h1>Sample <em>page</em></h1>",
    data: '<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage"}</script>',
    ...changes,
  };
  const { h1, ...head } = parts;
  return `<!doctype html><html><head>${Object.values(head).join("")}</head><body>${h1}${body}</body></html>`;
};
const problems = (changes: Record<string, string>, extra: { status?: number; headers?: Record<string, string> } = {}) =>
  checkPage({ path: "/sample", status: 200, headers: {}, ...extra, page: parsePage(html(changes)) }, ORIGIN).errors.join("; ");

describe("checkPage", () => {
  it("accepts a complete page", () => expect(problems({})).toBe(""));

  it.each([
    ["a missing title", { title: "" }, "title"],
    ["a missing description", { description: "" }, "description"],
    ["a missing canonical", { canonical: "" }, "canonical"],
    ["a canonical for another page", { canonical: '<link rel="canonical" href="https://example.org/other"/>' }, "canonical is"],
    ["two canonicals", { canonical: '<link rel="canonical" href="https://example.org/sample"/><link rel="canonical" href="https://example.org/b"/>' }, "2 canonical"],
    ["noindex", { robots: '<meta name="robots" content="noindex, follow"/>' }, "not to be indexed"],
    ["no main heading", { h1: "" }, "0 h1"],
    ["two main headings", { h1: "<h1>One</h1><h1>Two</h1>" }, "2 h1"],
    ["no sharing image", { image: "" }, "sharing image"],
    ["a relative sharing image", { image: '<meta property="og:image" content="/share.png"/>' }, "full https address"],
    ["broken structured data", { data: '<script type="application/ld+json">{oops</script>' }, "not valid JSON"],
    ["structured data without a context", { data: '<script type="application/ld+json">{"@type":"WebPage"}</script>' }, "schema.org"],
  ])("reports %s", (_name, changes, message) => expect(problems(changes)).toContain(message));

  it("reports a redirect or an error in the sitemap, and a noindex header", () => {
    expect(problems({}, { status: 308 })).toContain("308");
    expect(problems({}, { status: 500 })).toContain("500");
    expect(problems({}, { headers: { "x-robots-tag": "noindex" } })).toContain("not to be indexed");
  });

  it("ignores titles inside inline images", () => {
    expect(parsePage(html({}, "<svg><title>Logo</title></svg>")).titles).toEqual(["Sample page | Example"]);
  });
});

describe("checkSite", () => {
  const site = (pages: Record<string, string>) => checkSite(new Map(Object.entries(pages).map(([path, markup]) => [path, parsePage(markup)])), ORIGIN);

  it("reports repeated titles, missing sections and pages nothing links to", () => {
    const result = site({ "/a": html({}, '<a href="/b#here">b</a><a href="/b#gone">b</a>'), "/b": html({ title: "<title>Other</title>" }, '<p id="here"></p>') });
    expect(result.errors.join("; ")).toContain("/a, /b: same description");
    expect(result.errors.join("; ")).not.toContain("same title");
    expect(result.errors).toContain("/a: links to /b#gone, but that section does not exist");
    expect(result.errors.join("; ")).not.toContain("#here");
    expect(result.warnings.join("; ")).toContain("/a: no other checked page links to it");
  });
});

describe("addresses", () => {
  it("keeps only links on this site", () => {
    expect(internalTarget("/b/#part", "/a", ORIGIN)).toEqual({ path: "/b", hash: "part" });
    expect(internalTarget("#part", "/a", ORIGIN)).toEqual({ path: "/a", hash: "part" });
    for (const href of ["https://other.example/", "mailto:someone@example.org", "javascript:void(0)"]) expect(internalTarget(href, "/a", ORIGIN)).toBeNull();
  });

  it("spots sitemap entries that are not plain addresses on this site", () => {
    const entries = sitemapPaths("<loc>https://example.org/a</loc><loc>https://example.org/a?x=1</loc><loc>https://preview.example/a</loc>", ORIGIN);
    expect(entries.map((entry) => entry.problem === null)).toEqual([true, false, false]);
  });

  it("follows the longest robots rule for all crawlers", () => {
    const robots = "User-Agent: Other\nDisallow: /\n\nUser-Agent: *\nAllow: /\nDisallow: /admin\nAllow: /admin/help";
    expect(blockedByRobots(robots, "/guides")).toBe(false);
    expect(blockedByRobots(robots, "/admin/users")).toBe(true);
    expect(blockedByRobots(robots, "/admin/help")).toBe(false);
  });
});
