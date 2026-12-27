/** Run against a local production server: QA_ORIGIN=http://127.0.0.1:3100 npm run qa:date-difference.
 * QA_BROWSERS picks engines (default "chromium"; e.g. "chromium,firefox,webkit").
 * QA_SCREENSHOTS writes screenshots to an existing directory. QA_CHROMIUM uses an existing Chromium binary.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AxeBuilder } from "@axe-core/playwright";
import JSZip from "jszip";
import * as playwright from "playwright";

const url = new URL("/tools/date-difference-calculator", process.env.QA_ORIGIN ?? "http://127.0.0.1:3100").href;
const engines = (process.env.QA_BROWSERS ?? "chromium").split(",");
const shots = process.env.QA_SCREENSHOTS;
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const VIEWPORTS = [[320, 700], [375, 812], [390, 844], [414, 896], [768, 1024], [1024, 768], [1440, 900], [844, 390]];

const button = (page, name) => page.getByRole("button", { name, exact: true });
const start = (page) => page.locator("#date-studio-start");
const end = (page) => page.locator("#date-studio-end");
const text = (page, id) => page.getByTestId(id).innerText();
const result = (page) => page.locator("#date-result").innerText();

async function open(browser, options = {}) {
  const context = await browser.newContext({ timezoneId: "Asia/Gaza", acceptDownloads: true, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && /hydrat|react/i.test(message.text())) errors.push(message.text()); });
  await page.addInitScript(() => {
    window.__cls = 0;
    try { new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value; }).observe({ type: "layout-shift", buffered: true }); } catch { /* Chromium only */ }
  });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await start(page).waitFor();
  return { page, context, errors };
}

async function download(page, name) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
  return { name: file.suggestedFilename(), data: await readFile(await file.path()) };
}

async function axe(page, label) {
  // Colour transitions would otherwise be measured half way through.
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  const { violations } = await new AxeBuilder({ page }).include("#tool-workspace").withTags(AXE_TAGS).analyze();
  assert.deepEqual(violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => [n.target, n.failureSummary]) })), [], `axe: ${label}`);
}

async function layout(browser, engine, [width, height]) {
  const { page, context, errors } = await open(browser, { viewport: { width, height } });
  const fits = async (state) => {
    const problems = await page.evaluate(() => {
      const wide = document.documentElement.scrollWidth > window.innerWidth + 1 ? [`page ${document.documentElement.scrollWidth}`] : [];
      const root = document.querySelector("#date-calculate").closest("[data-tool-flow]");
      for (const el of root.querySelectorAll("button, a, input, select, textarea, p, dd, dt, h2, strong")) {
        if (el.closest(".sr-only")) continue;
        const box = el.getBoundingClientRect();
        if (!box.width) continue;
        if (box.right > window.innerWidth + 1 || box.left < -1) wide.push(`outside: ${el.tagName} ${el.textContent.slice(0, 30)}`);
        if (/^(P|DD|DT|H2|STRONG|BUTTON|A)$/.test(el.tagName) && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline") wide.push(`clipped: ${el.tagName} ${el.textContent.slice(0, 30)}`);
        if (/^(BUTTON|A|SELECT)$/.test(el.tagName) && (box.height < 24 || box.width < 24)) wide.push(`small target: ${el.textContent.slice(0, 30)}`);
      }
      return wide;
    });
    assert.deepEqual(problems, [], `${engine} ${width}px ${state}`);
  };
  await fits("default");
  if (engine === "chromium") {
    const cls = await page.evaluate(() => window.__cls);
    assert.ok(cls < 0.1, `layout shift ${cls} at ${width}`);
  }
  await page.getByLabel("Weekend", { exact: true }).selectOption("custom");
  await page.getByLabel("Or paste a list of holidays").fill("2026-07-13, not-a-date-but-something-very-long-and-unbroken-2026-99-99\n2026-07-14");
  await start(page).fill("0001-01-01");
  await end(page).fill("9999-12-31");
  await fits("largest values");
  await button(page, "Date & time").click();
  await fits("date and time");
  if (shots) await page.screenshot({ path: `${shots}/${engine}-${width}.png`, fullPage: true });
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`PASS ${engine} ${width}x${height} layout`);
}

async function accessibility(browser, engine, mode, width) {
  const { page, context } = await open(browser, { viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.evaluate((value) => { document.documentElement.dataset.mode = value; }, mode);
  await axe(page, `${mode} default`);
  await page.getByLabel("Weekend", { exact: true }).selectOption("custom");
  await start(page).fill("2026-07-10");
  await end(page).fill("2026-07-20");
  await page.getByLabel("Or paste a list of holidays").fill("2026-07-13\nwrong");
  await button(page, "Preview report").click();
  await page.locator("#date-shift-amount").fill("");
  await axe(page, `${mode} holidays, invalid holiday, report`);
  await end(page).fill("");
  await axe(page, `${mode} invalid date`);
  await button(page, "Date & time").click();
  await axe(page, `${mode} date and time`);
  if (shots) await page.screenshot({ path: `${shots}/${engine}-${mode}-${width}-a11y.png`, fullPage: true });
  await context.close();
  console.log(`PASS ${engine} axe ${mode} ${width}px (4 states)`);
}

async function keyboard(browser, engine) {
  const { page, context } = await open(browser, { viewport: { width: 1280, height: 800 } });
  await button(page, "Dates only").focus();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Date & time");
  // Walk the whole calculator: focus must move forward, be visible, and not get trapped.
  await page.locator("#date-weekend").focus();
  let previous = "";
  for (let i = 0; i < 45; i++) {
    const state = await page.evaluate(() => {
      const el = document.activeElement, style = getComputedStyle(el), box = el.getBoundingClientRect();
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return { inside: !!el.closest("[data-tool-flow]"), key: el.id || el.textContent, ring: style.boxShadow !== "none" || style.outlineStyle !== "none", covered: !!top && !el.contains(top) && !top.contains(el) };
    });
    if (!state.inside) break;
    assert.ok(state.ring, `no focus ring: ${state.key}`);
    assert.ok(!state.covered, `focused control is covered: ${state.key}`);
    previous = state.key;
    await page.keyboard.press("Tab");
  }
  assert.match(previous, /date-preset/, "Tab should reach the last control");
  await button(page, "Working days Skip weekends, holidays").focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "date-weekend");
  await context.close();
  console.log(`PASS ${engine} keyboard`);
}

async function features(browser, engine, width) {
  const permissions = engine === "chromium" ? ["clipboard-read", "clipboard-write"] : [];
  const { page, context, errors } = await open(browser, { viewport: { width, height: 900 }, permissions });
  const uploads = [];
  page.on("request", (request) => { if (request.method() !== "GET" || /2026-07-1\d/.test(request.url())) uploads.push(`${request.method()} ${request.url()} ${request.postData() ?? ""}`); });

  await start(page).fill("2024-02-28");
  await end(page).fill("2024-03-01");
  assert.equal(await text(page, "date-answer"), "2 days");
  assert.match(await result(page), /Counting both dates\s+3/);
  await page.waitForFunction(() => /Result: 2 days/.test(document.getElementById("date-announcer").textContent));

  await start(page).fill("2026-07-10");
  await end(page).fill("2026-07-14");
  await page.getByLabel("Count both the start and end dates").check();
  await page.getByLabel("Weekend", { exact: true }).selectOption("custom");
  await page.getByLabel("Friday", { exact: true }).check();
  await page.getByLabel("Sunday", { exact: true }).uncheck();
  const list = page.getByLabel("Or paste a list of holidays");
  await list.fill("2026-07-13\n2026-07-13\ninvalid");
  assert.match(await page.locator("#date-holidays-hint").innerText(), /not valid dates: invalid/);
  assert.equal(await list.getAttribute("aria-invalid"), "true");
  await page.getByLabel("Of what?").selectOption("workdays");
  assert.match(await page.locator("#date-find-date").innerText(), /Fix or remove the holiday dates/);
  await list.fill("");
  await page.locator("#date-holiday").fill("2026-07-13");
  await button(page, "Add date").click();
  assert.equal(await list.inputValue(), "2026-07-13");
  // 10 Fri off, 11 Sat off, 12 Sun, 13 Mon holiday, 14 Tue
  assert.equal(await text(page, "date-working-days"), "2 working days");
  const days = await page.getByTestId("work-calendar").locator("[data-day]").evaluateAll((els) => els.map((el) => el.dataset.day));
  assert.deepEqual(days, ["weekend", "weekend", "work", "holiday", "work"]);
  await button(page, "Remove 13 Jul 2026").click();
  assert.equal(await text(page, "date-working-days"), "3 working days");
  await list.fill("2026-07-13");

  await page.locator("#date-shift-amount").fill("1");
  assert.equal(await text(page, "date-target"), "Sunday, 12 Jul 2026");
  await page.getByLabel("Which way?").selectOption("before");
  assert.equal(await text(page, "date-target"), "Thursday, 9 Jul 2026");
  await page.locator("#date-shift-amount").fill("-1");
  assert.equal(await text(page, "date-target"), "Sunday, 12 Jul 2026");
  await page.getByLabel("Which way?").selectOption("after");
  await page.locator("#date-shift-amount").fill("1.5");
  assert.equal(await text(page, "date-target"), "No date found");
  await button(page, "90 days").click();
  assert.equal(await text(page, "date-target"), "Thursday, 8 Oct 2026");
  await page.locator("#date-shift-amount").fill("99999999");
  assert.match(await page.locator("#date-find-date").innerText(), /outside the supported years/);
  await page.locator("#date-shift-amount").fill("2");
  await button(page, "Use as end date").click();
  assert.equal(await end(page).inputValue(), "2026-07-12");

  if (engine === "chromium") {
    await button(page, "Copy result").click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^10 Jul 2026 to 12 Jul 2026: 2 days/);
    await button(page, "Copy date").click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "2026-07-12");
    await button(page, "Copy report").click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^# Date difference report/);
  }
  await page.evaluate(() => { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error("blocked")) } }); });
  await button(page, "Copy result").click();
  await page.locator("#date-feedback").getByText(/Could not access the clipboard/).waitFor();
  await button(page, "Dismiss").click();

  await button(page, "Swap dates").click();
  assert.match(await result(page), /The end is before the start/);
  await button(page, "Swap dates").click();

  // Changing mode keeps the dates already entered.
  await button(page, "Date & time").click();
  assert.equal((await start(page).inputValue()).slice(0, 10), "2026-07-10");
  assert.equal((await end(page).inputValue()).slice(0, 10), "2026-07-12");
  await start(page).fill("2026-07-13T09:00:01");
  await end(page).fill("2026-07-13T09:00:59");
  await page.getByLabel("Start UTC offset").selectOption("180");
  await page.getByLabel("End UTC offset").selectOption("180");
  assert.equal(await text(page, "date-answer"), "58s");
  await page.getByLabel("End UTC offset").selectOption("-240");
  assert.equal(await text(page, "date-answer"), "7h 0m 58s");
  assert.match(await result(page), /Total seconds\s+25,258/);

  const json = await download(page, /^Data file/);
  assert.equal(json.name, "date-difference-report.json");
  const report = JSON.parse(json.data);
  assert.equal(report.dateTimeResult.totalSeconds, 25258);
  const csv = await download(page, /^Milestones spreadsheet/);
  assert.equal(csv.name, "date-milestones.csv");
  const rows = csv.data.toString().split("\n");
  assert.equal(rows[0], "label,date,weekday,offset_days,progress_percent");
  assert.equal(rows.length - 1, report.milestones.length);
  const md = await download(page, /^Text report/);
  assert.equal(md.name, "date-difference-report.md");
  assert.match(md.data.toString(), /Duration: 7h 0m 58s/);
  const js = await download(page, /^Code for developers/);
  assert.equal(js.name, "date-difference.js");
  const helper = await import(`data:text/javascript;base64,${js.data.toString("base64")}`);
  assert.equal(helper.durationBetweenOffsets("2026-07-13T09:00:01", 180, "2026-07-13T09:00:59", -240), 25_258_000);
  assert.equal(helper.calendarDaysBetween("0099-12-31", "0100-01-01"), 1);
  const zip = await download(page, /^Download all/);
  assert.equal(zip.name, "date-difference-files.zip");
  const pack = await JSZip.loadAsync(zip.data, { checkCRC32: true });
  assert.deepEqual(Object.keys(pack.files).sort(), ["README.txt", "date-difference-report.json", "date-difference-report.md", "date-difference.js", "date-milestones.csv"]);
  assert.equal(JSON.parse(await pack.file("date-difference-report.json").async("string")).dateTimeResult.totalSeconds, 25258);
  assert.equal(await pack.file("date-milestones.csv").async("string"), csv.data.toString());

  await button(page, "Dates only").click();
  assert.equal(await start(page).inputValue(), "2026-07-13");
  await end(page).fill("");
  for (const name of ["Copy result", "Copy report", "Download all (ZIP)", "Preview report"]) assert.equal(await button(page, name).isDisabled(), true, name);
  for (const name of [/^Text report/, /^Milestones spreadsheet/, /^Data file/]) assert.equal(await page.getByRole("button", { name }).isDisabled(), true);
  assert.equal(await page.getByRole("button", { name: /^Code for developers/ }).isDisabled(), false);
  assert.equal(await end(page).getAttribute("aria-invalid"), "true");

  // Every example loads and gives a result.
  const ids = await page.locator("#date-preset option").evaluateAll((els) => els.map((el) => el.value).filter(Boolean));
  assert.equal(ids.length, 19);
  for (const id of ids) {
    await page.locator("#date-preset").selectOption(id);
    await button(page, "Load example").click();
    assert.match(await text(page, "date-answer"), /\d/, id);
  }
  // Guide links load examples, repeatedly, without leaving a hash behind.
  for (let i = 0; i < 2; i++) {
    await page.getByRole("link", { name: "Try 22:30 to 02:15" }).click();
    await page.waitForFunction(() => document.querySelector("[data-testid=date-answer]").textContent === "3h 45m 0s");
    assert.equal(await page.evaluate(() => location.hash), "");
    await button(page, "Reset").click();
    assert.equal(await text(page, "date-answer"), "7 days");
  }
  const links = await page.locator("a[data-date-example]").evaluateAll((els) => els.map((el) => el.dataset.dateExample));
  assert.ok(links.length >= 5 && links.every((id) => ids.includes(id)), "guide links must name real examples");
  assert.deepEqual(uploads.filter((line) => /2026-07-1\d/.test(line)), [], "entered dates must not leave the browser");
  assert.deepEqual(errors, []);
  await context.close();

  console.log(`PASS ${engine} ${width}px features, exports, examples, no uploads`);
}

let failed = 0;
for (const engine of engines) {
  const browser = await playwright[engine].launch({ executablePath: engine === "chromium" ? process.env.QA_CHROMIUM || undefined : undefined });
  const jobs = [
    ...VIEWPORTS.map((size) => () => layout(browser, engine, size)),
    () => features(browser, engine, 375), () => features(browser, engine, 1440), () => keyboard(browser, engine),
    ...["light", "dark"].flatMap((mode) => [320, 1440].map((width) => () => accessibility(browser, engine, mode, width))),
  ];
  const worker = async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((error) => { failed++; console.error(`FAIL ${engine}: ${error.message}\n${error.stack?.split("\n").find((line) => line.includes("date-difference.mjs")) ?? ""}`); }); };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
}
if (failed) { console.error(`${failed} failed`); process.exit(1); }
