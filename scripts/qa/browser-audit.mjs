import assert from "node:assert/strict";
import { appendFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const origin = new URL(process.env.QA_ORIGIN ?? "http://127.0.0.1:3100");
assert(["localhost", "127.0.0.1"].includes(origin.hostname), "Run the route crawler against a local server.");
const output = resolve(process.env.QA_OUTPUT ?? "/tmp/darma-browser-audit");
const routePath = (url) => new URL(url, origin).pathname.replace(/\/$/, "") || "/";
const isPublic = (path) => !/^\/(?:api|admin|dashboard|login|_next)(?:\/|$)/.test(path);
const paths = new Set();
function add(path) {
  if (isPublic(path)) paths.add(path);
}
await mkdir(output, { recursive: true });
const sitemap = await fetch(new URL("/sitemap.xml", origin));
assert.equal(sitemap.status, 200, "Local sitemap must load");
const liveSitemap = process.env.QA_SITEMAP ? await readFile(process.env.QA_SITEMAP, "utf8") : "";
for (const xml of [await sitemap.text(), liveSitemap]) {
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) add(routePath(match[1]));
}
for (const file of await readdir("src/app", { recursive: true })) {
  if (file === "page.tsx") add("/");
  if (!file.endsWith("/page.tsx") || file.includes("[") || file.includes("@")) continue;
  add("/" + file.split("/").slice(0, -1).filter((part) => !part.startsWith("(")).join("/"));
}

const catalog = JSON.parse(await readFile("content/explorer/catalog.json", "utf8"));
for (const item of catalog.items) {
  if (item.reviewed && !item.deleted) add(item.slug ? `/elements/${encodeURIComponent(item.slug)}` : `/element/${encodeURIComponent(item.id)}`);
}

const browser = await chromium.launch({ executablePath: process.env.QA_CHROMIUM });
const configurations = ["light", "dark"].flatMap((theme) => [
  { width: 320, height: 568 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
].map((viewport) => ({ ...viewport, theme })));
const filter = process.env.QA_FILTER ? new RegExp(process.env.QA_FILTER) : null;
const resultsPath = resolve(output, "browser-results.jsonl");
await writeFile(resultsPath, "");
const contexts = await Promise.all(configurations.map(({ width, height, theme }) =>
  browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: "reduce" }),
));
for (const [index, context] of contexts.entries()) {
  await context.addCookies([{ name: "theme", value: configurations[index].theme, url: origin.href }]);
}
const checked = new Set();

let recorded = 0;

async function inspect(context, path, configuration) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const result = { path, ...configuration, browser: browser.version(), at: new Date().toISOString() };
  try {
    const response = await page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded", timeout: 120000 });
    result.status = response?.status();
    result.actualPath = routePath(page.url());
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const state = await page.evaluate(() => {
      const root = document.documentElement;
      const buttons = [...document.querySelectorAll('button, [role="button"]')].filter((item) => item.getClientRects().length);
      return {
        title: document.title,
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        mainLandmarks: document.querySelectorAll("main, [role=main]").length,
        headings: [...document.querySelectorAll("h1")].filter((node) => node.getClientRects().length).map((node) => node.textContent.trim()),
        overflow: root.scrollWidth - root.clientWidth,
        theme: root.classList.contains("dark") || (root.dataset.mode === "dark" || root.dataset.theme === "dark") ? "dark" : "light",
        buttons: buttons.length,
        clippedButtons: buttons.filter((button) => button.clientWidth > 0 && button.scrollWidth > button.clientWidth + 2)
          .slice(0, 12).map((button) => ({ label: (button.getAttribute("aria-label") || button.textContent).trim().slice(0, 120), excess: button.scrollWidth - button.clientWidth })),
        links: [...new Set([...document.querySelectorAll("a[href]")].map((a) => a.href))],
      };
    });
    result.renderedTheme = state.theme;
    delete state.theme;
    const links = state.links.filter((href) => new URL(href).origin === origin.origin).map(routePath);
    result.internalLinks = [...new Set(links)];
    if (result.status >= 200 && result.status < 400) {
      for (const link of result.internalLinks) {
        if (link.includes(".") && !/\/(?:explore|element|elements)\//.test(link)) continue;
        add(link);
      }
    }
    delete state.links;
    Object.assign(result, state);
    if (process.env.QA_AXE !== "0" && result.status === 200) {
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      result.violations = axe.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map((node) => node.target) }));
      result.axeIncomplete = axe.incomplete.map(({ id, nodes }) => ({ id, count: nodes.length }));
    }
  } catch (error) {
    result.error = String(error);
  } finally {
    result.errors = [...new Set(errors)];
    await page.close();
  }
  return result;
}

const saveManifest = () => writeFile(resolve(output, "route-manifest.json"), JSON.stringify([...paths].sort(), null, 2));

try {
  while (true) {
    await saveManifest();
    const pending = [...paths].filter((path) => !checked.has(path) && (!filter || filter.test(path)));
    if (!pending.length) break;
    for (const path of pending) checked.add(path);
    const jobs = pending.flatMap((path) => contexts.map((context, index) => ({ path, context, configuration: configurations[index] })));
    let next = 0;
    const concurrency = Number(process.env.QA_CONCURRENCY ?? 4);
    await Promise.all(Array.from({ length: concurrency }, async () => {
      while (next < jobs.length) {
        const { path, context, configuration } = jobs[next++];
        const result = await inspect(context, path, configuration);
        await appendFile(resultsPath, JSON.stringify(result) + "\n");
        if (++recorded % 40 === 0) console.log(`${recorded} configurations recorded`);
      }
    }));
  }
  const records = (await readFile(resultsPath, "utf8")).trim().split("\n").filter(Boolean).map(JSON.parse);
  const failed = records.filter((x) => x.error || x.status == null || x.status >= 400 || x.renderedTheme !== x.theme || x.mainLandmarks !== 1 || x.overflow > 2 || x.clippedButtons?.length || x.errors.length || x.violations?.length);
  console.log(JSON.stringify({ paths: checked.size, configurations: records.length, flaggedConfigurations: failed.length }));
  process.exitCode = !records.length || failed.length ? 1 : 0;
} finally {
  await browser.close();
}
