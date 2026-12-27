/**
 * Browser checks for /tools/svg-library. See scripts/qa/README.md.
 *
 *   QA_ORIGIN=http://127.0.0.1:3100 node scripts/qa/svg-library.mjs
 *   QA_CHANNEL=chrome uses an installed browser. QA_CASE filters by name. QA_SHOTS=folder saves screenshots.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import playwright from "playwright";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:3100";
const url = new URL("/tools/svg-library", origin).href;
const shots = process.env.QA_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const { total, latestBatch, entries } = JSON.parse(readFileSync(new URL("../../src/app/tools/svg-library/catalog/index.json", import.meta.url), "utf8"));
const cases = [];
const test = (name, run, options = {}) => cases.push({ name, run, options });

const status = (page) => page.locator(".svg-library-result-line [role=status]");
const cards = (page) => page.locator(".svg-library-card");
const search = (page) => page.getByRole("searchbox", { name: "Search SVGs" });
const filter = (page, name) => page.getByRole("combobox", { name, exact: true });
const toggle = (page, name) => page.getByRole("checkbox", { name });
const shows = (page, count) => page.waitForFunction((text) => document.querySelector(".svg-library-result-line [role=status]").textContent.startsWith(text), `${count} of`);
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
async function open(page) {
  await page.goto(url, { waitUntil: "load" });
  // Search only works once the index is in, so a real result proves the page is ready.
  await search(page).fill("microscope");
  await page.waitForFunction((all) => { const text = document.querySelector(".svg-library-result-line [role=status]").textContent; return /^\d+ of/.test(text) && !text.startsWith(`${all} `); }, total);
  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await shows(page, total);
}
async function openItem(page, query, name) {
  await search(page).fill(query);
  await page.getByRole("button", { name: `View ${name}`, exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("link", { name: /View upstream/ }).waitFor();
  await dialog.locator("pre").first().waitFor();
  return dialog;
}
const axe = async (page, include) => {
  let builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.slice(0, 3).map((node) => node.target.join(" ")).join(" | ")}`);
};

test("first load stays light", async (page) => {
  const requested = [];
  page.on("request", (request) => requested.push(request.url()));
  const response = await page.goto(url, { waitUntil: "load" });
  assert.equal(response.status(), 200);
  const html = await response.text();
  assert(!html.includes("sourceBlobSha") && !html.includes("assetSha256"), "Full records are in the page");
  await page.waitForTimeout(1500);
  assert.equal(await cards(page).count(), 24);
  const svgs = new Set(requested.filter((item) => /\/svg-library\/.+\.svg/.test(item)));
  assert(svgs.size <= 24, `${svgs.size} SVG files requested`);
  assert.equal(await page.locator(".svg-library-card img:not([loading=lazy])").count(), 0);
  return { htmlKB: Math.round(html.length / 1024), svgFiles: svgs.size };
});

test("search, aliases and empty states", async (page) => {
  await open(page);
  await search(page).fill("car");
  await page.waitForFunction(() => /\bcar\b/i.test(document.querySelector(".svg-library-title-button")?.textContent ?? ""));
  await search(page).fill("residence");
  await page.waitForFunction(() => /home|house/i.test(document.querySelector(".svg-library-title-button")?.textContent ?? ""));
  await search(page).fill("zzzz-nothing");
  await page.getByRole("heading", { name: "No matching SVGs" }).waitFor();
  await page.locator(".svg-library-empty").getByRole("button", { name: "Clear filters" }).click();
  await shows(page, total);
  await toggle(page, /Saved/).check();
  await page.getByText("You have not saved any SVGs").waitFor();
});

test("filters", async (page) => {
  await open(page);
  const count = (test) => entries.filter(test).length;
  for (const [label, value, matches] of [
    ["Collection", "lucide", (item) => item.collection === "lucide"], ["Variant", "filled", (item) => item.variant === "filled"],
    ["Style", "pattern", (item) => item.style === "pattern"], ["License", "ISC", (item) => item.license.includes("ISC")],
  ]) {
    await filter(page, label).selectOption(value);
    await shows(page, count(matches));
    await filter(page, label).selectOption("all");
  }
  await page.getByRole("navigation", { name: "Browse by category" }).getByRole("button", { name: /^Weather/ }).click();
  await shows(page, count((item) => item.category === "Weather"));
  await toggle(page, "Animated only").check();
  await shows(page, count((item) => item.category === "Weather" && item.animated));
  const image = cards(page).first().locator("img");
  const before = await image.getAttribute("src");
  await toggle(page, "Play motion").check();
  assert.notEqual(await image.getAttribute("src"), before, "Motion preview did not change");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await toggle(page, "New additions").check();
  await shows(page, count((item) => item.batch === latestBatch));
});

test("pages", async (page) => {
  await open(page);
  const first = await page.locator(".svg-library-title-button").first().textContent();
  await page.getByRole("button", { name: "Next" }).click();
  await page.waitForFunction((title) => document.querySelector(".svg-library-title-button").textContent !== title, first);
  assert.match(await status(page).textContent(), /Page 2 of/);
  assert.equal(await cards(page).count(), 24);
  await page.getByRole("button", { name: "Previous" }).click();
  assert.match(await status(page).textContent(), /Page 1 of/);
});

test("favorites survive a reload", async (page) => {
  await open(page);
  await search(page).fill("squirrel");
  await page.getByRole("button", { name: "Save Squirrel", exact: true }).click();
  await page.goto(url);
  await page.getByText("Saved (1)").waitFor();
  await toggle(page, /Saved/).check();
  await shows(page, 1);
  await page.getByRole("button", { name: "Remove saved Squirrel" }).click();
  await page.getByText("You have not saved any SVGs").waitFor();
});

test("details, copy, download and links", async (page) => {
  await open(page);
  const item = entries.find((entry) => entry.id === "lucide-outline-squirrel");
  const file = await (await page.request.get(new URL(item.assetPath, origin).href)).text();
  const dialog = await openItem(page, "squirrel", "Squirrel");
  assert.match(await dialog.getByRole("link", { name: /View upstream/ }).getAttribute("href"), /^https:\/\/github\.com\/lucide-icons\/lucide\/blob\/[a-f\d]{40}\/icons\/squirrel\.svg$/);
  const license = await page.request.get(new URL(await dialog.getByRole("link", { name: /ISC/ }).getAttribute("href"), origin).href);
  assert.equal(license.status(), 200);
  assert.match(await license.text(), /ISC License/);
  const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: /Download/ }).first().click()]);
  assert.equal(download.suggestedFilename(), "lucide-outline-squirrel.svg");
  assert.equal(await readFile(await download.path(), "utf8"), file);
  await dialog.getByRole("button", { name: /Copy/ }).first().click();
  await page.waitForFunction((text) => navigator.clipboard.readText().then((copied) => copied.trim() === text.trim()), file);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
}, { clipboard: true });

test("older items open too", async (page) => {
  await open(page);
  const dialog = await openItem(page, "donut data", "Arc donut").catch(async () => {
    const chart = entries.find((entry) => entry.id === "vega-lite-arc-donut");
    return openItem(page, chart.title, chart.title);
  });
  await dialog.getByRole("link", { name: /Download chart spec/ }).waitFor();
});

test("black icons show on a dark preview, and the file is unchanged", async (page) => {
  await open(page);
  const dialog = await openItem(page, "squirrel lucide", "Squirrel");
  await dialog.getByRole("combobox", { name: "Background" }).selectOption("dark");
  const image = dialog.locator(".svg-library-detail-preview img");
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "invert(1)");
  const item = entries.find((entry) => entry.id === "lucide-outline-squirrel");
  assert.equal(new URL(await image.evaluate((node) => node.src)).pathname, item.assetPath);
  await dialog.getByRole("combobox", { name: "Background" }).selectOption("light");
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "none");
  await page.keyboard.press("Escape");
  const color = await openItem(page, "hedgehog fluent", "Hedgehog");
  await color.getByRole("combobox", { name: "Background" }).selectOption("dark");
  assert.equal(await color.locator(".svg-library-detail-preview img").evaluate((node) => getComputedStyle(node).filter), "none");
});

test("credit line for CC BY items", async (page) => {
  await open(page);
  const item = entries.find((entry) => entry.collection === "streamline-freehand" && entry.title === "Calculator") ?? entries.find((entry) => entry.collection === "streamline-freehand");
  await filter(page, "Collection").selectOption("streamline-freehand");
  const dialog = await openItem(page, item.title, item.title);
  await dialog.getByText("Credit to include").waitFor();
  await dialog.getByText(`"${item.title}" by Streamline, licensed under CC BY 4.0.`).waitFor();
});

test("keyboard only", async (page) => {
  await open(page);
  await search(page).fill("squirrel lucide");
  await shows(page, 1);
  await page.getByRole("button", { name: "View Squirrel", exact: true }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.locator("pre").first().waitFor();
  const reached = new Set();
  for (let i = 0; i < 25; i += 1) {
    await page.keyboard.press("Tab");
    const at = await page.evaluate(() => { const node = document.activeElement; const style = getComputedStyle(node); return { tag: node.tagName, inside: Boolean(node.closest("dialog")), visible: style.outlineStyle !== "none" || style.boxShadow !== "none" }; });
    if (!at.inside) continue;
    reached.add(at.tag);
    assert(at.visible, `No focus style on ${at.tag}`);
  }
  assert(reached.has("PRE"), "The code block cannot be reached");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "View Squirrel");
});

test("search stays quick", async (page) => {
  await open(page);
  const times = [];
  for (const query of ["tree", "car", "error", "loading", "weather rain", "people"]) {
    times.push(await page.evaluate(async (text) => {
      const input = document.querySelector(".svg-library-search input");
      const line = document.querySelector(".svg-library-result-line [role=status]");
      const before = line.textContent;
      const started = performance.now();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      while (line.textContent === before && performance.now() - started < 5000) await new Promise(requestAnimationFrame);
      return Math.round(performance.now() - started);
    }, query));
  }
  assert(Math.max(...times) < 1000, `Slowest search took ${Math.max(...times)} ms`);
  return { ms: times };
}, { alone: true });

test("failed index load is explained", async (page) => {
  // The index is the only large script chunk that names every asset.
  await page.route("**/_next/static/chunks/**", async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes("lucide-outline-squirrel") && (await response.text()).includes("latestBatch")) return route.abort();
    return route.fulfill({ response });
  });
  await page.goto(url);
  await page.getByRole("heading", { name: "The full library did not load" }).waitFor();
  assert.equal(await cards(page).count(), 24);
});

for (const width of [320, 360, 390, 412, 768, 1440]) {
  for (const theme of width === 390 || width === 1440 || width === 320 ? ["light", "dark"] : ["light"]) {
    test(`layout and accessibility ${width} ${theme}`, async (page, shot) => {
      await open(page);
      assert(await overflow(page) <= 0, "The page scrolls sideways");
      // The sticky header covers part of the controls once the page has scrolled.
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      assert.deepEqual(await axe(page), []);
      await shot("list");
      const dialog = await openItem(page, "squirrel", "Squirrel");
      assert(await overflow(page) <= 0, "The page scrolls sideways with details open");
      assert(await dialog.evaluate((node) => node.scrollWidth - node.clientWidth) <= 0, "The details scroll sideways");
      assert.deepEqual(await axe(page, ".svg-library-dialog"), []);
      await shot("details");
    }, { theme, viewport: { width, height: width < 768 ? 800 : 900 }, touch: width < 768 });
  }
}

const wanted = cases.filter(({ name }) => !process.env.QA_CASE || new RegExp(process.env.QA_CASE).test(name));
const browser = await playwright.chromium.launch({ channel: process.env.QA_CHANNEL });
let failed = 0;
async function runCase({ name, run, options }) {
  const { theme = "light", viewport = { width: 1280, height: 900 }, touch = false, clipboard = false } = options;
  const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: "reduce", hasTouch: touch, isMobile: touch, permissions: clipboard ? ["clipboard-read", "clipboard-write"] : [] });
  await context.addCookies([{ name: "theme", value: theme, url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const shot = async (state) => { if (shots) await page.screenshot({ path: path.join(shots, `${name.replace(/\W+/g, "-")}-${state}.png`) }); };
  try {
    const measured = await run(page, shot);
    assert.deepEqual(errors, [], "Uncaught errors");
    console.log(`PASS ${name}${measured ? ` ${JSON.stringify(measured)}` : ""}`);
  } catch (error) {
    failed += 1;
    await shot("failed").catch(() => {});
    console.log(`FAIL ${name}\n    ${String(error.message).slice(0, 700).replaceAll("\n", "\n    ")}`);
  }
  await context.close();
}
const queue = wanted.filter((item) => !item.options.alone);
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await runCase(queue.shift()); }));
// Timings mean little while other cases are running.
for (const item of wanted.filter((entry) => entry.options.alone)) await runCase(item);
await browser.close();
console.log(`${wanted.length - failed} of ${wanted.length} passed.`);
process.exitCode = failed ? 1 : 0;
