import { writeFile } from "node:fs/promises";
import { load } from "cheerio";
import { getToolRegistry } from "../../src/features/tools/registry";
import { isPublicReadyTool } from "../../src/features/tools/domain/publication";
import { DEFAULT_SITE_URL } from "../../src/features/tools/seo/site";

async function main() {
  const origin = new URL(process.argv[2] ?? DEFAULT_SITE_URL).origin;
  const canonicalOrigin = new URL(process.env.SEO_CANONICAL_ORIGIN ?? DEFAULT_SITE_URL).origin;
  const output = process.argv[3] ?? "/tmp/darma-tools-seo.json";
  const request = (path: string) => fetch(new URL(path, origin), {
    redirect: "manual",
    headers: { "User-Agent": "Googlebot" },
    signal: AbortSignal.timeout(60_000),
  });
  const catalog = await request("/tools");
  const $catalog = load(await catalog.text());
  const discoveryLinks = new Set($catalog("a[href]").map((_, a) => $catalog(a).attr("href") ?? "").get());
  const sitemap = await request("/sitemap.xml");
  const $sitemap = load(await sitemap.text(), { xmlMode: true });
  const sitemapUrls = $sitemap("url > loc").map((_, node) => $sitemap(node).text().trim()).get();
  const tools = getToolRegistry().list();

  function webApplications(value: unknown): Record<string, unknown>[] {
    if (Array.isArray(value)) return value.flatMap(webApplications);
    if (!value || typeof value !== "object") return [];
    const node = value as Record<string, unknown>;
    return [
      ...(node["@type"] === "WebApplication" || (Array.isArray(node["@type"]) && node["@type"].includes("WebApplication")) ? [node] : []),
      ...webApplications(node["@graph"]),
    ];
  }

  const images = new Map<string, Promise<Record<string, unknown>>>();
  function checkImage(url?: string) {
    if (!url) return Promise.resolve({ ok: false, reason: "missing" });
    if (!images.has(url)) images.set(url, (async () => {
      try {
        const parsed = new URL(url);
        const response = await request(parsed.origin === canonicalOrigin ? parsed.pathname + parsed.search : url);
        const mime = response.headers.get("content-type") ?? "";
        const bytes = Buffer.from(await response.arrayBuffer());
        const png = bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        return { url, status: response.status, mime, bytes: bytes.length,
          ...(png ? { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) } : {}),
          ok: response.status === 200 && mime.startsWith("image/") && bytes.length > 0 };
      } catch (error) {
        return { url, ok: false, reason: String(error) };
      }
    })());
    return images.get(url)!;
  }

  async function inspect(tool: (typeof tools)[number]) {
    const ready = isPublicReadyTool(tool);
    const expectedCanonical = new URL(tool.href, canonicalOrigin).href;
    const initialDiscovery = discoveryLinks.has(tool.href) || discoveryLinks.has(expectedCanonical);
    const sitemapCount = sitemapUrls.filter((url) => url === expectedCanonical).length;
    const lastmod = $sitemap("url").filter((_, node) => $sitemap(node).find("loc").text().trim() === expectedCanonical).find("lastmod").text().trim();
    const response = await request(tool.href);
    const html = await response.text();
    const $ = load(html);
    const meta = (name: string) => $(`meta[name="${name}"]`).attr("content");
    const canonical = $('link[rel="canonical"]').map((_, link) => $(link).attr("href")).get();
    const robots = [meta("robots"), meta("googlebot"), response.headers.get("x-robots-tag")].filter(Boolean).join(", ");
    const indexable = !/\bnoindex\b/i.test(robots);
    const applications: Record<string, unknown>[] = [];
    const jsonErrors: string[] = [];
    $('script[type="application/ld+json"]').each((_, script) => {
      try { applications.push(...webApplications(JSON.parse($(script).text()))); }
      catch (error) { jsonErrors.push(String(error)); }
    });
    const breadcrumbs = $('script[type="application/ld+json"]').toArray().filter((script) => $(script).text().includes('"BreadcrumbList"')).length;
    // A page marked private or no-store is rendered again for every crawler and every visitor.
    const cacheControl = response.headers.get("cache-control") ?? "";
    const og = await checkImage($('meta[property="og:image"]').attr("content"));
    const twitter = await checkImage(meta("twitter:image"));
    const heading = $("h1").map((_, h) => $(h).text().trim()).get();
    return {
      tool: tool.id, route: tool.href, ready, catalog: initialDiscovery, initialDiscovery, status: response.status,
      canonical, canonicalOk: canonical.length === 1 && canonical[0] === expectedCanonical,
      robots, indexable, sitemapCount, lastmod, title: $("title").first().text(), description: meta("description"),
      schemaCount: applications.length, jsonErrors, breadcrumbs, cacheControl, cacheable: !/private|no-store/i.test(cacheControl),
      freeOffer: applications.some((app) => {
        const offer = app.offers as { price?: unknown } | undefined;
        return app.isAccessibleForFree === true && Number(offer?.price) === 0;
      }),
      og, twitter, heading, htmlBytes: Buffer.byteLength(html),
      internalLinks: [...new Set($("a[href]").map((_, a) => $(a).attr("href") ?? "").get().filter((href) => href.startsWith("/tools/") && href !== tool.href))],
      contentReview: "BLOCKED – editorial review not assessed by HTTP check",
      functionalSmokeTest: "BLOCKED – browser smoke test not assessed by HTTP check",
    };
  }

  const results: Awaited<ReturnType<typeof inspect>>[] = [];
  // Limited concurrency avoids flooding preview or production servers.
  for (let i = 0; i < tools.length; i += 4) {
    results.push(...await Promise.all(tools.slice(i, i + 4).map(inspect)));
  }
  const publicResults = results.filter((row) => row.ready);
  const uniqueTitles = new Set(publicResults.map((row) => row.title));
  const uniqueDescriptions = new Set(publicResults.map((row) => row.description));
  const summary = {
    registered: tools.length, public: publicResults.length, catalogStatus: catalog.status, sitemapStatus: sitemap.status,
    discovery: publicResults.filter((r) => r.initialDiscovery).length,
    http200: publicResults.filter((r) => r.status === 200).length,
    canonical: publicResults.filter((r) => r.canonicalOk).length,
    indexable: publicResults.filter((r) => r.indexable).length,
    sitemap: publicResults.filter((r) => r.sitemapCount === 1).length,
    schema: publicResults.filter((r) => r.schemaCount === 1 && !r.jsonErrors.length).length,
    breadcrumb: publicResults.filter((r) => r.breadcrumbs === 1).length, cacheable: publicResults.filter((r) => r.cacheable).length,
    og: publicResults.filter((r) => r.og.ok).length, twitter: publicResults.filter((r) => r.twitter.ok).length,
    freeOffer: publicResults.filter((r) => r.freeOffer).length, oneH1: publicResults.filter((r) => r.heading.length === 1).length,
    uniqueTitles: uniqueTitles.size, uniqueDescriptions: uniqueDescriptions.size,
    fallbackLastmod: publicResults.filter((r) => r.lastmod.startsWith("2026-07-22")).length,
    descriptionOver160: publicResults.filter((r) => (r.description?.length ?? 0) > 160).length,
    titleOver60: publicResults.filter((r) => r.title.length > 60).length,
    nonPublicIndexable: results.filter((r) => !r.ready && r.indexable).map((r) => r.tool),
  };
  await writeFile(output, JSON.stringify({ origin, canonicalOrigin, summary, results }, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  const publicationFailures = results.filter((r) => r.ready
    ? r.status !== 200 || !r.initialDiscovery || !r.indexable || r.sitemapCount !== 1 || !r.canonicalOk || r.schemaCount !== 1 || r.jsonErrors.length > 0 || r.breadcrumbs !== 1 || !r.cacheable || !r.og.ok || !r.twitter.ok || !r.freeOffer || r.heading.length !== 1 || !r.title || !r.description
    : r.indexable || r.sitemapCount !== 0 || r.initialDiscovery);
  if (catalog.status !== 200 || sitemap.status !== 200 || publicationFailures.length || uniqueTitles.size !== publicResults.length || uniqueDescriptions.size !== publicResults.length) process.exitCode = 1;
  // Editorial relevance, title length, description length and browser usability remain review signals.
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
