import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright";

const origin = new URL(process.env.QA_ORIGIN ?? "http://127.0.0.1:3100");
assert(["localhost", "127.0.0.1"].includes(origin.hostname), "Use a local Darma instance.");
const batch = process.argv[2] ?? "03";
const cases = (await import(`./explore-expansion-cases-${batch}.mjs`)).default;
const require = createRequire(import.meta.url);
const monacoPackage = require.resolve("monaco-editor/package.json");
const monacoAssets = `https://cdn.jsdelivr.net/npm/monaco-editor@${require(monacoPackage).version}/min/vs/`;
const browser = await chromium.launch({ executablePath: process.env.QA_CHROMIUM, args: ["--no-sandbox"] });

async function checkLayout(frame) {
  const issues = await frame.locator("main").evaluate((main) => {
    const controls = [...main.querySelectorAll("button, input, textarea, select, label, h1, h2, output")];
    const problems = [];
    if (document.documentElement.scrollWidth > innerWidth) problems.push("Document overflow");
    const visible = controls.flatMap((element) => {
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) return [];
      const label = element.id || element.textContent.trim().slice(0, 35) || element.tagName;
      if (box.left < -1 || box.right > innerWidth + 1) problems.push(label + " outside preview");
      if (element.matches("button, h1, h2, output") && element.scrollWidth > element.clientWidth + 1) {
        problems.push(label + " clipped");
      }
      return element.matches("button, input, textarea, select") ? [{ label, box }] : [];
    });
    for (const [index, { label, box }] of visible.entries()) {
      for (const other of visible.slice(index + 1)) {
        const horizontal = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
        const vertical = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
        if (horizontal > 1 && vertical > 1) problems.push(label + " overlaps " + other.label);
      }
    }
    return problems;
  });
  assert.deepEqual(issues, []);
}

async function check(id, interact, width) {
  const item = JSON.parse(await readFile(`content/explorer/items/${id}.json`, "utf8"));
  const context = await browser.newContext({
    viewport: { width, height: width === 375 ? 812 : 900 },
    hasTouch: width === 375,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  try {
    await context.route(`${monacoAssets}**`, (route) => {
      const file = new URL(route.request().url()).pathname.split("/min/vs/")[1];
      return route.fulfill({ path: resolve(dirname(monacoPackage), "min/vs", file) });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    page.on("request", (request) => {
      if (!request.isNavigationRequest() && request.frame().url() === "about:srcdoc") {
        errors.push("Preview made a request to " + request.url());
      }
    });
    const response = await page.goto(new URL(`/elements/${item.slug}`, origin).href, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200);
    const frame = page.frameLocator('iframe[title="Element Preview"]');
    await frame.getByRole("heading", { name: item.title, exact: true }).waitFor();
    await checkLayout(frame);
    await interact(frame, page, width);
    await checkLayout(frame);

    const editor = page.getByText("Source editor", { exact: true }).locator("xpath=../..");
    for (const [tab, field] of [["html", "html"], ["css", "css"], ["js", "js"]]) {
      await editor.getByRole("button", { name: tab, exact: true }).click();
      await editor.locator(".monaco-editor").waitFor();
      const copy = editor.getByRole("button", { name: "Copy", exact: true });
      await copy.waitFor();
      if (width === 375) await copy.tap();
      else await copy.click();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), item[field]);
    }
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /^Export( HTML)?$/ }).click(),
    ]);
    const html = await readFile(await download.path(), "utf8");
    assert.match(download.suggestedFilename(), /\.html$/);
    assert.ok(html.includes(item.html) && html.includes(item.css) && html.includes(item.js));
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

let failed = 0;
try {
  for (const [id, interact] of Object.entries(cases)) {
    for (const width of [375, 1440]) {
      try {
        await check(id, interact, width);
        console.log(`PASS ${id} at ${width}px`);
      } catch (error) {
        failed++;
        console.error(`FAIL ${id} at ${width}px`, error);
      }
    }
  }
} finally {
  await browser.close();
}
console.log(`${Object.keys(cases).length * 2 - failed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
