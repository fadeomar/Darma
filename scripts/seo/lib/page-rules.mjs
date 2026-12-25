// Rules for reading a rendered page the way a search engine first sees it: the HTML and headers, with no scripts run.
import { load } from "cheerio";

export function parsePage(html) {
  const $ = load(html);
  const clean = (text) => (text ?? "").replace(/\s+/g, " ").trim();
  const text = (selector) => $(selector).toArray().map((node) => clean($(node).text()));
  const meta = (name) => clean($(`meta[name="${name}"], meta[property="${name}"]`).first().attr("content"));
  return {
    // Titles inside inline SVG are labels, not the page title.
    titles: $("title").toArray().filter((node) => !$(node).closest("svg").length).map((node) => clean($(node).text())),
    description: meta("description"),
    canonicals: $('link[rel="canonical"]').toArray().map((node) => $(node).attr("href") ?? ""),
    robots: `${meta("robots")},${meta("googlebot")}`.toLowerCase(),
    ogImage: meta("og:image"),
    h1: text("h1"),
    jsonLd: $('script[type="application/ld+json"]').toArray().map((node) => $(node).text()),
    ids: new Set($("[id]").toArray().map((node) => $(node).attr("id"))),
    links: $("a[href]").toArray().map((node) => $(node).attr("href")),
  };
}

/** Turns a link into { path, hash } when it stays on this site, or null when it does not. */
export function internalTarget(href, pagePath, origin) {
  if (/^(mailto|tel|javascript|data|blob):/i.test(href)) return null;
  let url;
  try { url = new URL(href, origin + pagePath); } catch { return null; }
  if (url.origin !== origin) return null;
  return { path: url.pathname.replace(/(.)\/$/, "$1"), hash: decodeURIComponent(url.hash.slice(1)) };
}

/** Problems with one page that is listed in the sitemap. Errors block a release, warnings are for a person to weigh up. */
export function checkPage({ path, status, headers = {}, page }, origin) {
  const errors = [];
  const warnings = [];
  if (status !== 200) return { errors: [`answers ${status}, but the sitemap must list only pages that answer 200`], warnings };

  if (page.titles.length !== 1 || !page.titles[0]) errors.push(`has ${page.titles.length} title elements, and needs one with text`);
  else if (page.titles[0].length > 70) warnings.push(`title is ${page.titles[0].length} characters: "${page.titles[0]}"`);
  if (!page.description) errors.push("has no meta description");
  else if (page.description.length < 50 || page.description.length > 260) warnings.push(`description is ${page.description.length} characters`);

  const expected = path === "/" ? [origin, `${origin}/`] : [origin + path];
  if (page.canonicals.length !== 1) errors.push(`has ${page.canonicals.length} canonical links, and needs one`);
  else if (!expected.includes(page.canonicals[0])) errors.push(`canonical is ${page.canonicals[0]}, not its sitemap address`);

  if (/noindex|none/.test(`${page.robots},${headers["x-robots-tag"] ?? ""}`.toLowerCase())) errors.push("is in the sitemap but asks not to be indexed");
  if (page.h1.length !== 1 || !page.h1[0]) errors.push(`has ${page.h1.length} h1 headings, and needs one with text`);
  if (!page.ogImage) errors.push("has no sharing image");
  else if (!/^https:\/\//.test(page.ogImage)) errors.push(`sharing image is not a full https address: ${page.ogImage}`);

  page.jsonLd.forEach((text, index) => {
    try {
      const data = JSON.parse(text);
      if (!JSON.stringify(data["@context"] ?? data[0]?.["@context"] ?? "").includes("schema.org")) errors.push(`structured data ${index + 1} has no schema.org context`);
    } catch { errors.push(`structured data ${index + 1} is not valid JSON`); }
  });
  return { errors, warnings };
}

/** Problems that show only when pages are compared. `pages` maps a path to its parsed page. */
export function checkSite(pages, origin) {
  const errors = [];
  const warnings = [];
  for (const [label, read] of [["title", (page) => page.titles[0]], ["description", (page) => page.description]]) {
    const seen = new Map();
    for (const [path, page] of pages) { const value = read(page)?.toLowerCase(); if (value) seen.set(value, [...(seen.get(value) ?? []), path]); }
    for (const paths of seen.values()) if (paths.length > 1) errors.push(`${paths.join(", ")}: same ${label}`);
  }
  const linked = new Set();
  for (const [path, page] of pages) for (const href of page.links) {
    const target = internalTarget(href, path, origin);
    if (!target) continue;
    if (target.path !== path) linked.add(target.path);
    if (target.hash && pages.has(target.path) && !pages.get(target.path).ids.has(target.hash)) errors.push(`${path}: links to ${target.path}#${target.hash}, but that section does not exist`);
  }
  for (const path of pages.keys()) if (path !== "/" && !linked.has(path)) warnings.push(`${path}: no other checked page links to it`);
  return { errors: [...new Set(errors)], warnings };
}

export const sitemapPaths = (xml, origin) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => {
  const url = new URL(match[1].trim().replaceAll("&amp;", "&"));
  return { path: url.pathname.replace(/(.)\/$/, "$1"), problem: url.origin !== origin ? `uses ${url.origin}` : url.search || url.hash ? "has a query or a hash" : null };
});

/** Reads only the rules for every crawler. Enough for the plain prefixes this site uses. */
export function blockedByRobots(robots, path) {
  let applies = false;
  let best = { length: -1, allow: true };
  for (const raw of robots.split(/\r?\n/)) {
    const [key, ...rest] = raw.replace(/#.*/, "").split(":");
    const value = rest.join(":").trim();
    if (/^user-agent$/i.test(key.trim())) applies = value === "*";
    else if (applies && /^(allow|disallow)$/i.test(key.trim()) && value && path.startsWith(value) && value.length > best.length) best = { length: value.length, allow: /^allow$/i.test(key.trim()) };
  }
  return !best.allow;
}
