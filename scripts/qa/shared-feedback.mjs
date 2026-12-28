/**
 * Browser checks for the shared CopyButton and WarningPanel, in every tool that uses them. See scripts/qa/README.md.
 *
 *   QA_ORIGIN=http://127.0.0.1:3100 node scripts/qa/shared-feedback.mjs
 *   QA_BROWSER=firefox|webkit. QA_CASE filters by tool.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import playwright from "playwright";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:3100";
const engine = process.env.QA_BROWSER ?? "chromium";
const filter = new RegExp(process.env.QA_CASE ?? ".");
const root = "src/app/tools";
const sources = (dir) => readdirSync(dir).flatMap((name) => { const file = path.join(dir, name); return statSync(file).isDirectory() ? sources(file) : /\.tsx$/.test(name) ? [readFileSync(file, "utf8")] : []; });
const using = (tag) => readdirSync(root).filter((slug) => !/^[_([]/.test(slug) && filter.test(slug) && statSync(path.join(root, slug)).isDirectory() && sources(path.join(root, slug)).some((code) => code.includes(tag)));

const browser = await playwright[engine].launch();
const seen = { copy: [], panel: [] }, skipped = { copy: [], panel: [] }, failures = [];
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function open(slug, width, blocked) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  page.errors = [];
  page.on("pageerror", (error) => page.errors.push(error.message));
  await page.addInitScript((refuse) => {
    window.copied = [];
    Object.defineProperty(navigator, "clipboard", { value: { writeText: (text) => refuse ? Promise.reject(new DOMException("denied", "NotAllowedError")) : (window.copied.push(text), Promise.resolve()) } });
    if (refuse) document.execCommand = () => false;
  }, blocked);
  const response = await page.goto(new URL(`/tools/${slug}`, origin).href, { waitUntil: "load" });
  if (response.status() === 404) { await context.close(); return null; }
  await page.waitForTimeout(1200);
  return page;
}

async function checkCopy(slug) {
  for (const width of [320, 1440]) for (const blocked of [true, false]) {
    const page = await open(slug, width, blocked);
    if (!page) return skipped.copy.push(`${slug} (not public)`);
    const label = `${slug} ${width} ${blocked ? "blocked" : "allowed"}`;
    try {
      const before = await overflow(page);
      const announcer = page.locator("[data-announcer]");
      let found = false;
      for (const button of (await page.locator("main button:enabled").filter({ hasText: /copy/i }).all()).slice(0, 8)) {
        if (!(await button.isVisible())) continue;
        const size = (await button.boundingBox())?.height;
        await button.focus();
        await page.keyboard.press("Enter");
        await page.waitForTimeout(200);
        if (!(await announcer.count())) continue;
        found = true;
        const text = await announcer.first().textContent();
        if (blocked) {
          assert.match(text, /Your browser blocked access to the clipboard/);
          await page.locator("main button").filter({ hasText: "Copy failed" }).first().waitFor();
        } else {
          assert.doesNotMatch(text, /blocked/);
          assert.equal(await page.evaluate(() => window.copied.length > 0), true, "Nothing was copied");
        }
        assert.equal(await page.evaluate(() => document.activeElement.tagName), "BUTTON", "Focus was lost");
        assert((await overflow(page)) <= Math.max(before, 0) + 1, "The message makes the page wider");
        assert(((await page.evaluate(() => document.activeElement.getBoundingClientRect().height)) - size) < 30, "The message breaks the button");
        break;
      }
      assert.deepEqual(page.errors, []);
      if (!found) { if (!skipped.copy.includes(slug)) skipped.copy.push(slug); } else if (!seen.copy.includes(slug)) seen.copy.push(slug);
    } catch (error) { failures.push(`copy ${label}: ${String(error.message).split("\n").slice(0, 4).join(" ")}`); } finally { await page.context().close(); }
  }
}

async function checkPanel(slug) {
  for (const width of [320, 1440]) {
    const page = await open(slug, width, false);
    if (!page) return skipped.panel.push(`${slug} (not public)`);
    try {
      const count = await page.evaluate(() => {
        // The severity word in a pill, followed by a message, is unique to WarningPanel.
        const panels = [...document.querySelectorAll("section[aria-live=polite]")].filter((node) => /^(Info|Success|Warning|Danger)$/m.test(node.innerText.replace(/^(INFO|SUCCESS|WARNING|DANGER)$/gm, (word) => word[0] + word.slice(1).toLowerCase())));
        panels.forEach((node) => node.setAttribute("data-qa-panel", ""));
        document.head.insertAdjacentHTML("beforeend", "<style>*{transition:none!important}</style>");
        return panels.length;
      });
      if (!count) { if (!skipped.panel.includes(slug)) skipped.panel.push(slug); continue; }
      if (!seen.panel.includes(slug)) seen.panel.push(slug);
      for (const mode of ["light", "dark"]) {
        await page.evaluate((value) => document.documentElement.setAttribute("data-mode", value), mode);
        const { violations } = await new AxeBuilder({ page }).include("[data-qa-panel]").withRules(["color-contrast"]).analyze();
        assert.deepEqual(violations.flatMap(({ nodes }) => nodes.map((node) => node.any[0]?.message)), [], mode);
      }
    } catch (error) { failures.push(`panel ${slug} ${width}: ${String(error.message).split("\n").slice(0, 6).join(" ")}`); } finally { await page.context().close(); }
  }
}

const jobs = [...using("<CopyButton").map((slug) => () => checkCopy(slug)), ...using("<WarningPanel").map((slug) => () => checkPanel(slug))];
await Promise.all(Array.from({ length: Number(process.env.QA_WORKERS ?? 5) }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job(); }));
await browser.close();
console.log(`${engine}: CopyButton checked in ${seen.copy.length} tools, WarningPanel in ${seen.panel.length}.`);
if (skipped.copy.length) console.log(`No usable copy button on first load: ${skipped.copy.join(", ")}`);
if (skipped.panel.length) console.log(`No panel on first load: ${skipped.panel.join(", ")}`);
failures.forEach((failure) => console.log(`FAIL ${failure}`));
if (!failures.length) console.log("PASS");
process.exit(failures.length || !(seen.copy.length + seen.panel.length) ? 1 : 0);
