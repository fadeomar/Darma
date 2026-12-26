// Opens every page in the sitemap and checks the HTML a search engine receives.
// Usage: npm run seo:pages                                    starts the local production build and checks it
//        npm run seo:pages -- --base=https://example.org      checks a running site
//        npm run seo:pages -- --images                        also opens every sharing image
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { blockedByRobots, checkPage, checkSite, internalTarget, parsePage, sitemapPaths } from "./lib/page-rules.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = Object.fromEntries(process.argv.slice(2).map((arg) => { const [key, ...rest] = arg.replace(/^--/, "").split("="); return [key, rest.length ? rest.join("=") : true]; }));
const WORKERS = 8;
/** Low-value pages that must stay out of the index and out of the sitemap. */
const MUST_NOT_INDEX = ["/search?q=css", "/resources?q=css"];

async function freePort() {
  return new Promise((resolve, reject) => { const server = net.createServer(); server.once("error", reject); server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); }); });
}

async function startBuild() {
  if (!fs.existsSync(path.join(ROOT, ".next/BUILD_ID"))) throw new Error("There is no production build. Run npm run build first.");
  const port = await freePort();
  // Run Next directly, so that stopping this process really stops the server.
  const server = spawn(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(port), "-H", "127.0.0.1"], {
    // The bundled Explore projects, so the check needs no database.
    cwd: ROOT, stdio: "ignore", env: { ...process.env, EXPLORER_CONTENT_SOURCE: "json" },
  });
  const base = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error("The production server stopped before it was ready.");
    try { if ((await fetch(`${base}/robots.txt`)).ok) return { base, stop: () => server.kill() }; } catch { /* Not ready yet. */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  server.kill();
  throw new Error("The production server did not answer within 30 seconds.");
}

/** Reads the whole answer inside the retry, because a slow connection can also fail halfway through a page. */
async function open(url) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
      return { status: response.status, headers: response.headers, text: await response.text() };
    } catch (error) {
      if (attempt === 2) return { status: `no answer (${error?.cause?.code ?? error?.name})`, headers: new Headers(), text: "" };
    }
  }
}
async function pool(items, run) {
  const queue = [...items];
  await Promise.all(Array.from({ length: WORKERS }, async () => { while (queue.length) await run(queue.shift()); }));
}

async function check(base) {
  const errors = [];
  const warnings = [];
  const robots = (await open(`${base}/robots.txt`)).text;
  const sitemapUrl = robots.match(/^sitemap:\s*(\S+)/im)?.[1];
  if (!sitemapUrl) throw new Error("robots.txt does not name a sitemap.");
  // The canonical origin comes from the site itself, so a local build is checked against the real address.
  const origin = new URL(sitemapUrl).origin;
  const entries = sitemapPaths((await open(base + new URL(sitemapUrl).pathname)).text, origin);
  if (!entries.length) throw new Error("The sitemap is empty or could not be read.");

  const listed = new Set();
  for (const entry of entries) {
    if (entry.problem) errors.push(`sitemap: ${entry.path} ${entry.problem}`);
    if (listed.has(entry.path)) errors.push(`sitemap: ${entry.path} is listed twice`);
    if (blockedByRobots(robots, entry.path)) errors.push(`${entry.path}: is in the sitemap but blocked by robots.txt`);
    listed.add(entry.path);
  }

  const pages = new Map();
  await pool(listed, async (target) => {
    const response = await open(base + target);
    const page = parsePage(response.text);
    const result = checkPage({ path: target, status: response.status, headers: Object.fromEntries(response.headers), page }, origin);
    errors.push(...result.errors.map((message) => `${target}: ${message}`));
    warnings.push(...result.warnings.map((message) => `${target}: ${message}`));
    if (response.status === 200) pages.set(target, page);
  });
  const site = checkSite(pages, origin);
  errors.push(...site.errors);
  warnings.push(...site.warnings);

  const sources = new Map();
  for (const [from, page] of pages) for (const href of page.links) {
    const target = internalTarget(href, from, origin);
    if (target && !pages.has(target.path) && !sources.has(target.path)) sources.set(target.path, from);
  }
  await pool(sources, async ([target, from]) => {
    const response = await open(base + target);
    if (typeof response.status !== "number" || response.status >= 400) errors.push(`${from}: links to ${target}, which answers ${response.status}`);
    else if (response.status >= 300) warnings.push(`${from}: links to ${target}, which redirects`);
  });

  for (const target of MUST_NOT_INDEX) {
    const response = await open(base + target);
    const page = parsePage(response.text);
    if (response.status !== 200 || !/noindex/.test(`${page.robots},${response.headers.get("x-robots-tag") ?? ""}`)) errors.push(`${target}: must answer 200 and ask not to be indexed`);
  }

  if (args.images) await pool(new Set([...pages.values()].map((page) => page.ogImage).filter(Boolean)), async (image) => {
    const url = new URL(image, origin);
    const response = await open(url.origin === origin ? base + url.pathname + url.search : image);
    if (response.status !== 200 || !/^image\//.test(response.headers.get("content-type") ?? "")) errors.push(`sharing image ${image} answers ${response.status}`);
  });
  return { errors: errors.sort(), warnings: warnings.sort(), checked: pages.size, links: sources.size, origin };
}

const started = args.base ? { base: String(args.base).replace(/\/+$/, ""), stop: () => {} } : await startBuild();
let result;
try { result = await check(started.base); } finally { started.stop(); }

for (const message of result.warnings) console.log(`WARNING: ${message}`);
for (const message of result.errors) console.error(`ERROR: ${message}`);
const summary = `Checked ${result.checked} sitemap pages and ${result.links} other internal links for ${result.origin}. ${result.errors.length} errors, ${result.warnings.length} warnings.`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, ["## SEO page check", "", summary, "", ...result.errors.map((message) => `- **Error:** ${message}`), ...result.warnings.slice(0, 50).map((message) => `- Warning: ${message}`), ""].join("\n"));
process.exitCode = result.errors.length ? 1 : 0;
