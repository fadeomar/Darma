/**
 * Browser checks for /tools/bmi-calculator. See scripts/qa/README.md.
 *
 *   QA_ORIGIN=http://127.0.0.1:3100 node scripts/qa/bmi-calculator.mjs
 *   QA_CASE="fits 375" runs matching checks only.
 *   QA_CHROMIUM=/path/to/chromium uses a browser that is already installed.
 *   QA_BROWSERS=chromium,firefox,webkit (default: all three; a missing one fails)
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AxeBuilder } from "@axe-core/playwright";
import JSZip from "jszip";
import playwright from "playwright";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:3100";
const url = new URL("/tools/bmi-calculator", origin).href;
const names = (process.env.QA_BROWSERS ?? "chromium,firefox,webkit").split(",");
const HISTORY = "darma:bmi-calculator:v1:history";
const cases = [];
const test = (name, run, options = {}) => cases.push({ name, run, options });

const height = (page) => page.getByLabel("Height in centimetres");
const weight = (page) => page.getByLabel("Weight in kilograms", { exact: true });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const value = (page) => page.getByTestId("bmi-value");
const category = (page) => page.getByTestId("bmi-category");
const more = (page) => page.getByText("Add more detail (optional)").click();
const text = async (locator) => (await locator.innerText()).trim();
// React attaches this key to elements it controls.
const isInteractive = () =>
  Object.keys(document.querySelector("[data-field]") ?? {}).some((key) => key.startsWith("__reactProps"));
const interactive = (page) => page.evaluate(isInteractive);
async function calculate(page, cm = "175", kg = "70") {
  await height(page).fill(cm);
  await weight(page).fill(kg);
  await button(page, "Calculate BMI").click();
}
async function download(page, act) {
  const [file] = await Promise.all([page.waitForEvent("download"), act()]);
  return { name: file.suggestedFilename(), body: await readFile(await file.path()) };
}
const project = (config) => ({
  name: "measurements.json", mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify({ schema: "darma.bmi-screening", version: 1, config })),
});

test("starts empty, with nothing presented as a result", async (page) => {
  assert.equal(await height(page).inputValue(), "");
  assert.equal(await value(page).count(), 0);
});

test("calculates with only a keyboard and moves focus to the result", async (page) => {
  await height(page).focus();
  await page.keyboard.type("175");
  await page.keyboard.press("Tab");
  await page.keyboard.type("70");
  await page.keyboard.press("Enter");
  await value(page).waitFor();
  assert.equal(await text(value(page)), "22.9");
  assert.equal(await text(category(page)), "Healthy weight");
  assert.match(await page.evaluate(() => document.activeElement?.textContent ?? ""), /Your BMI\s*22\.9\s*kg\/m²\s*Healthy weight/);
});

test("keeps answers typed before scripts have loaded", async (page) => {
  let release;
  const typed = new Promise((done) => { release = done; });
  await page.route(/_next\/static\/.*\.js/, async (route) => {
    await typed;
    await route.continue();
  });
  await page.goto(url, { waitUntil: "commit" });
  await height(page).fill("175");
  await weight(page).fill("70");
  await more(page);
  await page.getByLabel("I am pregnant").check();
  assert.equal(await interactive(page), false);
  release();
  await page.waitForFunction(isInteractive);
  await button(page, "Calculate BMI").click();
  assert.equal(await text(value(page)), "22.9");
  assert.equal(await text(category(page)), "Adult categories do not apply");
}, { manual: true });

test("keeps the category and displayed number consistent at a threshold", async (page) => {
  await calculate(page, "200", "99.85");
  assert.equal(await text(value(page)), "24.96");
  assert.equal(await text(category(page)), "Healthy weight");
  await calculate(page, "200", "100");
  assert.equal(await text(value(page)), "25.0");
  assert.equal(await text(category(page)), "Overweight");
});

test("places the marker on the right part of the scale", async (page) => {
  for (const [kg, left] of [["100", "40.00"], ["120", "60.00"], ["40", "0.00"], ["200", "100.00"]]) {
    await calculate(page, "200", kg);
    await page.locator(`[data-marker="${left}"]`).waitFor();
  }
});

test("explains mistakes, focuses the first one and shows no result", async (page) => {
  await calculate(page, "1.75", "70kg");
  await page.getByText("1.75 m is 175 cm").waitFor();
  await page.waitForFunction(() => document.activeElement?.getAttribute("data-field") === "height");
  assert.equal(await height(page).getAttribute("aria-invalid"), "true");
  assert.equal(await weight(page).inputValue(), "70kg");
  assert.equal(await value(page).count(), 0);
});

test("shows a focus ring on every control, including fields with errors", async (page) => {
  await more(page);
  await page.getByText("Compare another weight (optional)").click();
  await button(page, "Calculate BMI").click();
  await page.waitForFunction(() => document.activeElement?.getAttribute("data-field") === "height");
  const seen = [];
  await page.getByRole("radio", { name: /Metric/ }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 16; i += 1) {
    // Rings fade in, so wait for one instead of reading it straight away.
    await page.waitForFunction(() => {
      const node = document.activeElement;
      const ring = (element) => element && /0px 0px 0px 4px/.test(getComputedStyle(element).boxShadow);
      return ring(node) || ring(node?.nextElementSibling) || ring(node?.closest("label"));
    }, undefined, { timeout: 2000 }).catch(async () => {
      throw new Error(`No focus ring on ${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 160))}`);
    });
    seen.push(await page.evaluate(() => document.activeElement?.getAttribute("data-field") ?? document.activeElement?.tagName));
    if (i < 15) await page.keyboard.press("Tab");
  }
  for (const name of ["INPUT", "height", "weight", "age", "waist", "pregnant", "highMuscle", "otherWeight", "BUTTON"]) assert(seen.includes(name), name);
});

test("removes an old result as soon as a measurement changes", async (page) => {
  await calculate(page);
  await value(page).waitFor();
  await weight(page).fill("7");
  assert.equal(await value(page).count(), 0);
  await page.getByRole("heading", { name: "Result needs updating" }).waitFor();
  assert.equal(await button(page, "See an example").count(), 0);
  await weight(page).fill("80");
  await button(page, "Update result").click();
  assert.equal(await text(value(page)), "26.1");
});

test("switches units repeatedly without changing the result", async (page) => {
  await calculate(page, "173.3", "68.45");
  const before = await text(value(page));
  for (let i = 0; i < 5; i += 1) {
    await page.getByRole("radio", { name: /Imperial/ }).check();
    assert.equal(await text(value(page)), before);
    await page.getByRole("radio", { name: /Metric/ }).check();
  }
  assert.equal(await weight(page).inputValue(), "68.45");
  assert.equal(await height(page).inputValue(), "173.3");
});

test("accepts feet, inches and pounds", async (page) => {
  await page.getByRole("radio", { name: /Imperial/ }).check();
  await page.getByLabel("Height: feet").fill("5");
  await page.getByLabel("Height: inches").fill("9");
  await page.getByLabel("Weight in pounds", { exact: true }).fill("154");
  await button(page, "Calculate BMI").click();
  assert.equal(await text(value(page)), "22.7");
});

test("withholds adult categories in pregnancy and under 20", async (page) => {
  await more(page);
  await page.getByLabel("I am pregnant").check();
  await page.getByLabel("Waist in centimetres").fill("90");
  await calculate(page);
  const result = page.getByTestId("bmi-result");
  assert.equal(await text(category(page)), "Adult categories do not apply");
  assert.doesNotMatch(await result.innerText(), /healthy weight|reference weight range|BMI scale|0\.51/i);
  await result.getByText("Waist-to-height ratio is not calculated here").waitFor();
  await page.getByLabel("I am pregnant").uncheck();
  await page.getByLabel("Age in years").fill("19");
  await button(page, "Calculate BMI").click();
  await result.getByRole("link", { name: /child and teen/ }).waitFor();
  assert.equal(await button(page, "Save on this device").count(), 0);
});

test("labels the example, does not offer to save it and leaves the form alone", async (page) => {
  await height(page).fill("160");
  await button(page, "See an example").click();
  await page.getByText("Example BMI").waitFor();
  assert.equal(await button(page, "Save on this device").count(), 0);
  assert.equal(await height(page).inputValue(), "160");
  assert.equal(await weight(page).inputValue(), "");
  await button(page, "Close example").click();
  assert.equal(await value(page).count(), 0);
});

test("opens the measuring pictures with a keyboard", async (page) => {
  const form = page.locator("[data-bmi-form]");
  await more(page);
  for (const [name, title] of [["height", "How to stand to measure your height"], ["waist", "Where to measure your waist"]]) {
    const picture = form.getByRole("img", { name: title });
    assert.equal(await picture.isVisible(), false);
    await form.locator("summary", { hasText: `How to measure your ${name}` }).focus();
    await page.keyboard.press("Enter");
    await picture.waitFor();
  }
});

test("copies the same limits the page shows", async (page) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (copied) => { window.copied = copied; } } });
  });
  const copy = async () => {
    await button(page, "Copy summary").click();
    await page.getByText("Summary copied.").waitFor();
    return page.evaluate(() => window.copied);
  };
  await calculate(page);
  assert.match(await copy(), /assumes an adult aged 20 or over/);
  await page.getByTestId("bmi-result").getByText("assumes an adult aged 20 or over").waitFor();
  await more(page);
  await page.getByLabel("Waist in centimetres").fill("110");
  await calculate(page, "200", "140");
  assert.match(await copy(), /arithmetic only/);
  await page.getByLabel("I am pregnant").check();
  await button(page, "Calculate BMI").click();
  const summary = await copy();
  assert.match(summary, /not designed for use during pregnancy/);
  assert.doesNotMatch(summary, /ratio: 0/);
});

test("saves only on request, survives a reload, restores and deletes", async (page) => {
  const stored = () => page.evaluate((key) => localStorage.getItem(key), HISTORY);
  await more(page);
  await page.getByLabel("Age in years").fill("66");
  await calculate(page);
  await value(page).waitFor();
  assert.equal(await stored(), null);
  await button(page, "Save on this device").click();
  await page.getByText("Saved in this browser only.").waitFor();
  assert.doesNotMatch(await stored(), /"age"|pregnan|muscle|athlete/);
  await calculate(page);
  await button(page, "Save on this device").click();
  await page.getByText("already saved this result today").waitFor();
  await calculate(page, "175", "72");
  await button(page, "Save on this device").click();

  await page.reload();
  await page.getByText("Saved results (2)").click();
  await page.getByRole("button", { name: /^Use again/ }).last().click();
  assert.equal(await text(value(page)), "22.9");
  await more(page);
  await page.getByLabel("Age in years").fill("500");
  await page.getByRole("button", { name: /^Use again/ }).last().click();
  const refused = await page.getByText("These saved measurements could not be used").boundingBox();
  assert(refused.height > 10, "the reason is visible");
  await page.getByRole("button", { name: /^Delete result/ }).first().click();
  await page.getByText("Saved results (1)").waitFor();

  const all = button(page, "Delete all");
  await all.click();
  const dialog = page.getByRole("dialog");
  await page.waitForFunction(() => document.activeElement?.textContent === "Keep them");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.getByText("Saved results (1)").waitFor();
  await all.click();
  await dialog.getByRole("button", { name: "Delete all" }).click();
  await page.getByText("Saved results (0)").waitFor();
  assert.equal(await stored(), null);
});

test("copes with damaged and full storage", async (page) => {
  await page.evaluate((key) => localStorage.setItem(key, "{broken"), HISTORY);
  await page.reload();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
  });
  await calculate(page);
  await button(page, "Save on this device").click();
  await page.getByText("Your browser would not save this").waitFor();
});

test("opens valid files and refuses incomplete ones without changing the form", async (page) => {
  await height(page).fill("160");
  await page.getByText("Open a measurements file").click();
  const input = page.locator("input[type=file]");
  await input.setInputFiles(project({ heightCm: 180 }));
  await page.getByText("weight in this file is missing").waitFor();
  assert.equal(await height(page).inputValue(), "160");
  await input.setInputFiles({ name: "big.json", mimeType: "application/json", buffer: Buffer.alloc(100_001, 32) });
  await page.getByText("too large").waitFor();
  await input.setInputFiles(project({ system: "metric", weightKg: 80, heightCm: 180, waistCm: 90, age: 30 }));
  assert.equal(await text(value(page)), "24.7");
  assert.equal(await page.getByLabel("Age in years").inputValue(), "30");
});

test("downloads files that match the result", async (page) => {
  await calculate(page);
  await page.getByText("Download", { exact: true }).click();
  const pick = (label) => download(page, () => page.getByRole("button", { name: label }).click());
  const report = await pick(/^Report/);
  assert.match(report.body.toString(), /\*\*BMI:\*\* 22\.9/);
  assert.match((await pick(/^Spreadsheet/)).body.toString(), /,22\.9,Healthy weight,yes,/);
  assert.equal(JSON.parse((await pick(/^Measurements file/)).body).config.weightKg, 70);
  const zip = await pick(/^Everything/);
  assert.equal(zip.name, "bmi-result.zip");
  const files = (await JSZip.loadAsync(zip.body)).files;
  assert.deepEqual(Object.keys(files).sort(), ["bmi-measurements.json", "bmi-result.csv", "bmi-result.md", "method-and-sources.txt"]);
  for (const name of ["bmi-measurements.json", "bmi-result.csv", "bmi-result.md"]) {
    assert.match(await files[name].async("string"), /assumes an adult aged 20 or over/, name);
  }
  assert.match(await files["method-and-sources.txt"].async("string"), /If no age is entered/);

  // The downloaded file opens again and gives the same result.
  await button(page, "Clear").click();
  await page.getByText("Open a measurements file").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "bmi-measurements.json", mimeType: "application/json", buffer: await files["bmi-measurements.json"].async("nodebuffer"),
  });
  await value(page).waitFor();
  assert.equal(await text(value(page)), "22.9");
  assert.equal(await weight(page).inputValue(), "70");
});

test("prints only the result", async (page) => {
  await calculate(page);
  await value(page).waitFor();
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator(".bmi-print-area").isVisible(), true);
  assert.equal(await page.locator("h1").isVisible(), false);
  assert.match(await page.locator(".bmi-print-area").innerText(), /22\.9[\s\S]*assumes an adult aged 20 or over[\s\S]*not a diagnosis/);
});

test("never sends measurements or puts them in the address or storage", async (page) => {
  const sent = [];
  page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
  await calculate(page, "187.31", "83.47");
  await page.getByRole("radio", { name: /Imperial/ }).check();
  await page.waitForTimeout(1500);
  const leaks = /187\.31|83\.47|23\.79|"?bmi"?[=:]\s*2/;
  assert.deepEqual(sent.filter((line) => leaks.test(decodeURIComponent(line))), []);
  assert.equal(page.url(), url);
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })), leaks);
});

test("still calculates after the connection is lost", async (page) => {
  await page.context().setOffline(true);
  await calculate(page);
  assert.equal(await text(value(page)), "22.9");
});

for (const [width, h] of [[320, 700], [375, 812], [390, 844], [768, 1024], [1024, 768], [1440, 900], [667, 375]]) {
  test(`fits ${width}x${h} with 44px main controls`, async (page) => {
    const fits = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    if (width < 400) {
      const input = await height(page).boundingBox();
      assert(input.y + input.height <= h, `the first field is on the first screen (y=${input.y})`);
    }
    await more(page);
    for (const summary of await page.locator("[data-bmi-form] summary", { hasText: "How to measure" }).all()) await summary.click();
    await fits();
    await calculate(page);
    await value(page).waitFor();
    await fits();
    const box = await value(page).boundingBox();
    assert(box.y >= 0 && box.y < h, `result is on screen (y=${box.y})`);
    for (const control of [button(page, "Calculate BMI"), button(page, "Clear"), weight(page), button(page, "Copy summary"), button(page, "Print")]) {
      assert((await control.boundingBox()).height >= 44);
    }
  }, { viewport: { width, height: h } });
}

for (const theme of ["light", "dark"]) {
  test(`passes automated WCAG checks in ${theme} mode`, async (page) => {
    const scan = async (state) => {
      const { violations } = await new AxeBuilder({ page }).include("#tool-workspace")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      assert.deepEqual(violations.map((v) => `${state}: ${v.id} ${v.nodes[0].target}`), []);
    };
    await scan("start");
    await button(page, "Calculate BMI").click();
    await scan("errors");
    await more(page);
    for (const summary of await page.locator("[data-bmi-form] summary", { hasText: "How to measure" }).all()) await summary.click();
    await page.getByLabel(/lot of muscle/).check();
    await calculate(page);
    await button(page, "Save on this device").click();
    await page.getByText("Saved results (1)").click();
    await page.getByText("Download", { exact: true }).click();
    await scan("result");
    await button(page, "Delete all").click();
    await scan("dialog");
    await button(page, "Keep them").click();
    await weight(page).fill("95");
    await scan("needs updating");
    for (const kg of ["50", "85", "110"]) {
      await weight(page).fill(kg);
      await button(page, "Calculate BMI").click();
      await scan(`${kg} kg`);
    }
    await page.getByLabel("I am pregnant").check();
    await button(page, "Calculate BMI").click();
    await scan("pregnant");
    const { violations } = await new AxeBuilder({ page }).include(".bmi-article")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    assert.deepEqual(violations.map((v) => `article: ${v.id} ${v.nodes[0].target}`), []);
  }, { theme });
}

let failed = 0;
async function runBrowser(name) {
  const browser = await playwright[name].launch(name === "chromium" && process.env.QA_CHROMIUM ? { executablePath: process.env.QA_CHROMIUM } : {});
  const queue = cases.filter(({ name: title }) => !process.env.QA_CASE || new RegExp(process.env.QA_CASE).test(title));
  await Promise.all(Array.from({ length: 2 }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { theme = "light", viewport = { width: 1280, height: 900 } } = item.options;
      const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: "reduce", acceptDownloads: true });
      await context.addCookies([{ name: "theme", value: theme, url: origin }]);
      const page = await context.newPage();
      page.setDefaultTimeout(10_000);
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      try {
        if (!item.options.manual) {
          await page.goto(url, { waitUntil: "load", timeout: 60_000 });
          await page.waitForFunction(isInteractive);
        }
        await item.run(page);
        assert.deepEqual(errors, []);
        console.log(`PASS ${name}: ${item.name}`);
      } catch (error) {
        failed += 1;
        console.log(`FAIL ${name}: ${item.name}\n     ${String(error).slice(0, 900)}`);
      } finally {
        await context.close();
      }
    }
  }));
  await browser.close();
}

const outcomes = await Promise.allSettled(names.map(runBrowser));
for (const [index, outcome] of outcomes.entries()) {
  if (outcome.status === "rejected") {
    failed += 1;
    console.log(`FAIL ${names[index]} did not run: ${String(outcome.reason).slice(0, 300)}`);
  }
}
console.log(failed ? `${failed} failed` : `All checks passed in ${names.join(", ")}`);
process.exitCode = failed ? 1 : 0;
