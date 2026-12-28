/**
 * Browser checks for /tools/timezone-converter. See scripts/qa/README.md.
 *
 *   QA_ORIGIN=http://127.0.0.1:3100 node scripts/qa/timezone-converter.mjs
 *   QA_BROWSER=firefox|webkit. QA_CHROMIUM=path uses an installed Chromium. QA_CASE filters by name. QA_SHOTS=folder saves screenshots.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import JSZip from "jszip";
import playwright from "playwright";

const origin = process.env.QA_ORIGIN ?? process.env.TOOL_URL ?? "http://127.0.0.1:3100";
const url = new URL("/tools/timezone-converter", origin).href;
const engine = process.env.QA_BROWSER ?? "chromium";
const shots = process.env.QA_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

const cases = [];
const test = (name, run, options = {}) => cases.push({ name, run, options });
const button = (page, name, exact = true) => page.getByRole("button", { name, exact });
const task = (page, name) => page.getByRole("group", { name: "Choose a planning task" }).getByRole("button", { name });
const results = (page) => page.getByRole("region", { name: "Planning results" });
const notice = (page) => results(page).getByRole("status").first();
const row = (page, zone) => page.locator(`[data-zone="${zone}"]`);

async function open(page) {
  await page.goto(url, { waitUntil: "load" });
  // The catalogue size only appears with the full list once the page is interactive.
  await page.waitForFunction(() => /Search (\d{3,}) time zones/.test(document.querySelector("#tz-inputs")?.textContent ?? ""));
}
async function setSource(page, zone, date, time) {
  await page.getByRole("combobox", { name: "Source city or time zone" }).fill(zone);
  await page.getByRole("option").filter({ hasText: zone }).first().click();
  await page.getByLabel("Date", { exact: true }).fill(date);
  await page.getByLabel("Local time", { exact: true }).fill(time);
}
async function addCity(page, query, name) {
  await page.getByRole("combobox", { name: "Add a city or time zone" }).fill(query);
  await page.getByRole("option", { name }).first().click();
  await button(page, `Remove ${name}`).waitFor();
}
async function download(page, name) {
  const waiting = page.waitForEvent("download");
  await button(page, name).click();
  const file = await waiting;
  return { name: file.suggestedFilename(), data: await readFile(await file.path()) };
}
const parseCsv = (text) => {
  assert.equal(text.charCodeAt(0), 0xfeff, "CSV has no UTF-8 marker");
  const table = [[""]];
  let quoted = false;
  for (let index = 1; index < text.length; index++) {
    const char = text[index], line = table.at(-1);
    if (quoted) {
      if (char !== '"') line[line.length - 1] += char;
      else if (text[index + 1] === '"') { line[line.length - 1] += '"'; index++; } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") line.push("");
    else if (char === "\n") table.push([""]);
    else line[line.length - 1] += char;
  }
  const [header, ...body] = table;
  return body.map((cells) => { assert.equal(cells.length, header.length); return Object.fromEntries(header.map((key, index) => [key, cells[index]])); });
};
const unfold = (ics) => Object.fromEntries(ics.replace(/\r\n /g, "").trim().split("\r\n").map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1)]));
const axe = async (page, label) => {
  // Scroll past the inputs so the sticky results link is in its resting place. The keyboard case checks that it never covers focus.
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  const { violations } = await new AxeBuilder({ page }).include("#tz-workspace").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  assert.deepEqual(violations.map(({ id, nodes }) => `${label} ${id}: ${nodes.slice(0, 3).map((node) => `${node.target.join(" ")} ${node.any[0]?.message ?? ""}`).join(" | ")}`), []);
};
const noOverflow = async (page, label) => {
  const problem = await page.evaluate(() => {
    const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const clipped = [...document.querySelectorAll("#tz-workspace button, #tz-workspace h3, #tz-workspace p")].filter((node) => node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1 && !node.closest(".sr-only") && !node.querySelector(".sr-only")).map((node) => node.textContent.slice(0, 60));
    return extra > 1 || clipped.length ? { extra, clipped } : null;
  });
  assert.equal(problem, null, `${label}: ${JSON.stringify(problem)}`);
};

test("starts on the visitor's own time zone", async (page) => {
  await open(page);
  await row(page, "Asia/Gaza").waitFor();
  assert.match(await row(page, "Asia/Gaza").innerText(), /your source/);
  assert.equal(await row(page, "Europe/London").count(), 1);
  assert(Math.abs(Date.now() - Date.parse(`${(await page.getByText(/^\d{4}-\d\d-\d\d · \d\d:\d\d$/).first().innerText()).replace(" · ", "T")}Z`)) < 180_000);
});

test("old browser names are shown under the current name", async (page) => {
  await open(page);
  await row(page, "Asia/Kolkata").waitFor();
  await page.getByRole("combobox", { name: "Add a city or time zone" }).fill("Katmandu");
  const options = page.getByRole("listbox").getByRole("option");
  await options.first().waitFor();
  assert.equal(await options.count(), 1);
  assert.match(await options.innerText(), /Asia\/Kathmandu/);
}, { timezoneId: engine === "firefox" ? "Asia/Kolkata" : "Asia/Calcutta" });

test("finds cities by country, accent-free name and identifier", async (page) => {
  await open(page);
  await addCity(page, "saudi", "Riyadh");
  await addCity(page, "sao paulo", "São Paulo");
  await addCity(page, "Australia/Lord_Howe", "Lord Howe");
  await button(page, "Remove Riyadh").click();
  assert.equal(await row(page, "Asia/Riyadh").count(), 0);
  await page.waitForFunction(() => document.activeElement.getAttribute("aria-label")?.startsWith("Remove "));
});

test("asks which repeated time is meant before anything can be shared", async (page) => {
  await open(page);
  await setSource(page, "Europe/London", "2027-10-31", "01:30");
  const copy = button(page, "Copy comparison");
  await page.getByRole("radio", { name: /Earlier/ }).waitFor();
  assert(await copy.isDisabled());
  await task(page, /Share & export/).click();
  for (const name of ["Download ICS", "Comparison CSV", "Download JSON audit", "Download Markdown report", "Download ZIP"]) assert(await button(page, name).isDisabled(), name);
  await page.getByText(/This time occurs twice. Choose/).waitFor();
  await page.getByRole("radio", { name: /Later/ }).check();
  const event = unfold((await download(page, "Download ICS")).data.toString());
  assert.equal(event.DTSTART, "20271031T013000Z");
  await page.getByLabel("Date", { exact: true }).fill("2027-03-28");
  await page.getByText(/This local time does not exist/).first().waitFor();
  assert.equal(await page.getByLabel("Date", { exact: true }).getAttribute("aria-invalid"), "true");
  assert(await button(page, "Download ICS").isDisabled());
});

test("copies exactly what is on screen and says so", async (page) => {
  await open(page);
  await setSource(page, "Asia/Gaza", "2027-07-14", "23:30");
  await button(page, "24h clock").click();
  await button(page, "Copy time in Tokyo").click();
  await notice(page).filter({ hasText: "Copied the time in Tokyo." }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "Tokyo: Thu, Jul 15, 2027, 05:30 to 06:30 (UTC+9)");
  await button(page, "Copy comparison").click();
  await notice(page).filter({ hasText: "Copied the comparison." }).waitFor();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(text.split("\n").length, 5);
  assert.match(text, /Gaza: Wed, Jul 14, 2027, 23:30 to Thu, Jul 15, 2027, 00:30 \(UTC\+3\)/);
}, { chromiumOnly: true });

test("a refused copy is reported, not hidden", async (page) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) } }));
  await open(page);
  await button(page, "Copy comparison").click();
  await notice(page).filter({ hasText: "Could not copy the comparison" }).waitFor();
  assert.equal(await button(page, "Copied").count(), 0);
});

test("planning from another city keeps the same moment", async (page) => {
  await open(page);
  await setSource(page, "Asia/Gaza", "2027-07-14", "20:00");
  await button(page, "Plan from here: Tokyo").click();
  await axe(page, "comparison without a clock change");
  assert.equal(await page.getByLabel("Date", { exact: true }).inputValue(), "2027-07-15");
  assert.equal(await page.getByLabel("Local time", { exact: true }).inputValue(), "02:00");
  await page.getByText("2027-07-14 · 17:00").waitFor();
  await button(page, "Plan from here: Gaza").click();
  assert.equal(await page.getByLabel("Local time", { exact: true }).inputValue(), "20:00");
});

test("suggests upcoming round times and applies one", async (page) => {
  await open(page);
  await task(page, /Find meeting times/).click();
  await page.getByLabel("Search range").selectOption("24");
  await page.getByLabel("Slot interval").selectOption("15");
  const use = page.getByRole("button", { name: /^Use this time/ });
  assert((await use.count()) > 0);
  const label = await use.nth(1).getAttribute("aria-label");
  const [, time, half] = label.match(/^Use this time: (\d\d:\d\d) (AM|PM)/);
  await use.nth(1).click();
  await notice(page).filter({ hasText: "Suggested time applied." }).waitFor();
  const [hour, minute] = time.split(":").map(Number);
  const applied = await page.getByLabel("Local time", { exact: true }).inputValue();
  assert.equal(applied, `${String((hour % 12) + (half === "PM" ? 12 : 0)).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
  await page.waitForFunction(() => document.activeElement.id === "tz-results");
});

test("a city can keep its own working hours", async (page) => {
  await open(page);
  await setSource(page, "Asia/Gaza", "2027-07-14", "12:00");
  await page.getByText("Different hours in some cities").click();
  await page.getByLabel("Set hours for").selectOption("Asia/Tokyo");
  await page.getByLabel("Workday starts in Tokyo", { exact: true }).fill("16:00");
  await page.getByLabel("Workday ends in Tokyo", { exact: true }).fill("23:00");
  assert.match(await row(page, "Asia/Tokyo").innerText(), /Inside working hours\s+16:00 to 23:00/);
  await task(page, /Share & export/).click();
  const csv = parseCsv((await download(page, "Comparison CSV")).data.toString());
  assert.deepEqual([csv.find((item) => item.zone === "Asia/Tokyo").working_start, csv.find((item) => item.zone === "Europe/London").working_start], ["16:00", "08:00"]);
  await page.getByLabel("Workday ends in Tokyo", { exact: true }).fill("16:00");
  await page.getByText("Fix the working hours to download the ZIP.").waitFor();
  assert(await button(page, "Download ZIP").isDisabled());
});

test("invalid meeting lengths and equal hours are explained", async (page) => {
  await open(page);
  for (const value of ["0", "1441", ""]) {
    await page.getByLabel("Length in minutes").fill(value);
    await page.getByRole("alert").filter({ hasText: "Enter a whole number from 1 to 1440" }).waitFor();
    assert(await button(page, "Copy comparison").isDisabled());
  }
  await button(page, "45 minutes").click();
  assert.equal(await page.getByLabel("Length in minutes").inputValue(), "45");
  await page.getByLabel("Workday ends", { exact: true }).fill("08:00");
  await page.getByRole("alert").filter({ hasText: "Choose two different valid times" }).waitFor();
});

test("every task card and example works, and can be undone", async (page) => {
  await open(page);
  await page.getByLabel("Event title").fill("My plan");
  const modes = { planner: "Suggested meeting times", comparison: "Local time in each city", batch: "Convert a schedule", exports: "Download and share" };
  const expected = { now: "comparison", meeting: "planner", interview: "planner", launch: "comparison", webinar: "comparison", handoff: "comparison", travel: "comparison", "clock-change": "comparison", schedule: "batch", calendar: "exports" };
  assert.equal(await page.locator("[data-use-case]").count(), 10);
  for (const [id, mode] of Object.entries(expected)) {
    await page.locator(`[data-use-case="${id}"]`).click();
    await results(page).getByRole("heading", { level: 2, name: modes[mode] }).waitFor();
    if (await button(page, "Undo").count()) await button(page, "Undo").click();
    assert.equal(await page.getByLabel("Event title").inputValue(), "My plan", id);
  }
  await button(page, "Show all 18 scenarios").click();
  assert.equal(await page.locator("[data-preset]").count(), 18);
  for (const preset of await page.locator("[data-preset]").all()) {
    await preset.click();
    assert((await page.getByLabel("Date", { exact: true }).inputValue()) >= new Date().toISOString().slice(0, 10));
    assert.equal(await page.locator("#tz-date-error").count(), 0);
    assert((await page.locator("[data-zone]").count()) >= 4);
  }
  await button(page, "Reset").click();
  await notice(page).filter({ hasText: "Everything is back" }).waitFor();
  assert.match(await row(page, "Asia/Gaza").innerText(), /your source/);
});

const BATCH = "=SUM(1) | 2027-07-14 09:00 America/New_York\nاجتماع الفريق | 2027-07-14 16:00 Asia/Gaza\nbroken line\nFold | 2027-10-31 01:30 Europe/London\nTypo | 2027-07-14 09:00 London";

test("batch rows can be reviewed, fixed and exported", async (page) => {
  await open(page);
  await task(page, /Convert a schedule/).click();
  await page.getByLabel("Batch schedule", { exact: true }).fill(BATCH);
  await page.getByText("5 events: 3 converted, 3 to review").waitFor();
  await button(page, "Show only events to review").click();
  assert.equal(await results(page).locator("details").count(), 3);
  await results(page).locator("summary", { hasText: "Typo" }).click();
  await page.getByText("Did you mean Europe/London?").waitFor();
  await results(page).locator("summary", { hasText: "Fold" }).click();
  await page.getByRole("button", { name: /^Later \(01:30 UTC\)/ }).click();
  await page.getByText("5 events: 3 converted, 2 to review").waitFor();
  assert.match(await page.getByLabel("Batch schedule", { exact: true }).inputValue(), /Europe\/London later\n/);
  await button(page, "Export batch").click();
  const rows = parseCsv((await download(page, "Batch CSV")).data.toString());
  assert.equal(rows.length, 3 * 5 + 2);
  assert.equal(rows[0].label, "'=SUM(1)");
  assert.equal(rows[5].label, "اجتماع الفريق");
  const fold = rows.find((item) => item.label === "Fold" && item.target_zone === "Asia/Tokyo");
  assert.deepEqual([fold.status, fold.utc_iso, fold.target_date, fold.target_time, fold.target_offset], ["valid", "2027-10-31T01:30:00.000Z", "2027-10-31", "10:30", "UTC+9"]);
  assert.equal(rows.filter((item) => item.status === "invalid").length, 2);
});

test("a long schedule is converted in parts and stays responsive", async (page) => {
  await open(page);
  for (const city of ["Riyadh", "Dubai", "Cairo", "Singapore", "Sydney", "Paris", "Berlin", "Chicago", "Denver", "Toronto", "Seoul"]) await addCity(page, city, city);
  await task(page, /Convert a schedule/).click();
  const text = Array.from({ length: 1201 }, (_, index) => `Event ${index + 1} | 2027-07-14 09:00 America/New_York`).join("\n");
  // Playwright's simulated typing is slow for long text in any textarea, so paste or set the value as a person would.
  const box = page.getByLabel("Batch schedule", { exact: true });
  if (engine === "chromium") await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  await box.press("ControlOrMeta+a");
  const started = Date.now();
  if (engine === "chromium") await box.press("ControlOrMeta+v");
  else await box.evaluate((node, value) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(node, value); node.dispatchEvent(new Event("input", { bubbles: true })); }, text);
  await page.getByText("500 events: 500 converted, 0 to review").waitFor();
  const elapsed = Date.now() - started;
  assert.equal(await results(page).locator("details").count(), 100);
  await button(page, "Show 100 more").click();
  assert.equal(await results(page).locator("details").count(), 200);
  assert(elapsed < 8000, `500 rows took ${elapsed} ms`);
  await page.getByLabel("Part to convert and export").selectOption("2");
  await page.getByText("201 events: 201 converted, 0 to review").waitFor();
  await button(page, "Export batch").click();
  const file = await download(page, "Batch CSV");
  assert.equal(file.name, "batch-schedule-part-3.csv");
  const rows = parseCsv(file.data.toString());
  assert.deepEqual([rows[0].line, rows.at(-1).line, rows.length], ["1001", "1201", 201 * 16]);
  const json = JSON.parse((await download(page, "Download JSON audit")).data.toString());
  assert.deepEqual(json.batchPart, { part: 3, parts: 3, firstLine: 1001, lastLine: 1201 });
  return `500 events by 16 cities on screen in ${elapsed} ms`;
});

test("all exports agree with the page", async (page) => {
  await open(page);
  await setSource(page, "Asia/Gaza", "2027-07-14", "22:45");
  await button(page, "24h clock").click();
  const title = "مراجعة, خطة; الربع \\ الثالث ".repeat(5).trim();
  await page.getByLabel("Event title").fill(title);
  await button(page, "90 minutes").click();
  const shown = {};
  for (const item of await page.locator("[data-zone]").all()) shown[await item.getAttribute("data-zone")] = (await item.innerText()).match(/(\d\d:\d\d) to (\d\d:\d\d)/).slice(1, 3);
  await task(page, /Share & export/).click();
  const csv = parseCsv((await download(page, "Comparison CSV")).data.toString());
  const json = JSON.parse((await download(page, "Download JSON audit")).data.toString());
  const markdown = (await download(page, "Download Markdown report")).data.toString();
  assert.equal(csv.length, Object.keys(shown).length);
  for (const item of csv) {
    assert.deepEqual([item.start_time, item.end_time], shown[item.zone], item.zone);
    const audit = json.comparison.find((entry) => entry.zone === item.zone);
    assert.deepEqual([audit.start.time24, audit.start.dateKey, audit.end.dateKey], [item.start_time, item.local_date, item.end_date]);
    assert(markdown.includes(`| ${item.city} | ${item.local_date} | ${item.start_time} | ${item.end_date} | ${item.end_time} |`), item.city);
  }
  assert.equal(json.source.resolvedIso, "2027-07-14T19:45:00.000Z");
  assert.equal(json.candidateSlots.length, 8);
  const raw = (await download(page, "Download ICS")).data;
  const ics = raw.toString();
  assert(ics.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  assert(!/[^\r]\n/.test(ics));
  const event = unfold(ics);
  assert.deepEqual([event.DTSTART, event.DTEND], ["20270714T194500Z", "20270714T211500Z"]);
  assert.equal(event.SUMMARY.replace(/\\([\\;,])/g, "$1"), title);
  assert.match(event.DESCRIPTION, /Gaza: Wed\\, Jul 14\\, 2027 22:45 to Thu\\, Jul 15\\, 2027 00:15/);
  const zip = await JSZip.loadAsync((await download(page, "Download ZIP")).data);
  assert.deepEqual(Object.keys(zip.files).sort(), ["README.txt", "batch-schedule.csv", "meeting.ics", "timezone-audit.json", "timezone-helper.js", "timezone-report.md", "zone-comparison.csv"]);
  assert.deepEqual(parseCsv(await zip.file("zone-comparison.csv").async("string")), csv);
  assert.equal(JSON.parse(await zip.file("timezone-audit.json").async("string")).source.resolvedIso, json.source.resolvedIso);
  assert.equal(unfold(await zip.file("meeting.ics").async("string")).UID, event.UID);
  let table;
  new Function("console", await zip.file("timezone-helper.js").async("string"))({ table: (value) => { table = value; } });
  assert.equal(table.length, csv.length);
  await task(page, /Convert a schedule/).click();
  await button(page, "Clear batch").click();
  await task(page, /Share & export/).click();
  assert(await button(page, "Batch CSV").isDisabled());
  const empty = await JSZip.loadAsync((await download(page, "Download ZIP")).data);
  assert(!empty.file("batch-schedule.csv"));
  assert.match(await empty.file("README.txt").async("string"), /There is no batch file/);
});

test("a failed ZIP can be tried again", async (page) => {
  await page.addInitScript(() => {
    const original = URL.createObjectURL;
    let failed = false;
    URL.createObjectURL = (blob) => { if (!failed && blob.type === "application/zip") { failed = true; throw new Error("no memory"); } return original.call(URL, blob); };
  });
  await open(page);
  await task(page, /Share & export/).click();
  await button(page, "Download ZIP").click();
  await page.getByRole("alert").filter({ hasText: "The ZIP could not be created" }).waitFor();
  assert.equal((await download(page, "Download ZIP")).name, "darma-timezone-planning-pack.zip");
  assert.equal(await page.getByRole("alert").filter({ hasText: "The ZIP could not" }).count(), 0);
});

test("nothing entered leaves the browser, and ZIP code loads only when used", async (page) => {
  await open(page);
  const sent = [], scripts = [];
  page.on("request", (request) => { sent.push(`${request.method()} ${request.url()} ${request.postData() ?? ""}`); if (request.resourceType() === "script") scripts.push(request.url()); });
  await page.getByLabel("Event title").fill("PRIVATEMARKER");
  await task(page, /Convert a schedule/).click();
  await page.getByLabel("Batch schedule", { exact: true }).fill("PRIVATEMARKER | 2027-07-14 09:00 UTC");
  await task(page, /Share & export/).click();
  await page.waitForTimeout(300);
  const before = scripts.length;
  await download(page, "Download ZIP");
  assert(!sent.some((request) => request.includes("PRIVATEMARKER")));
  assert(scripts.length > before, "ZIP library was already loaded");
});

for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
  test(`layout and accessibility at ${width}`, async (page) => {
    await open(page);
    await addCity(page, "Kentucky/Louisville", "Louisville");
    await addCity(page, "Buenos Aires", "Buenos Aires");
    for (const mode of ["light", "dark"]) {
      await page.evaluate((value) => { document.documentElement.setAttribute("data-mode", value); document.head.insertAdjacentHTML("beforeend", "<style>*{transition:none!important}</style>"); }, mode);
      await page.getByRole("combobox", { name: "Source city or time zone" }).fill("Europe/London");
      await page.getByRole("option").filter({ hasText: "Europe/London" }).first().click();
      for (const [name, date] of [[/Convert time/, "2027-10-31"], [/Find meeting times/, "2027-07-14"], [/Convert a schedule/, "2027-07-14"], [/Share & export/, "2027-10-31"]]) {
        await page.getByLabel("Date", { exact: true }).fill(date);
        await page.getByLabel("Local time", { exact: true }).fill("01:30");
        await task(page, name).click();
        // Narrow layouts move focus to the results on the next frame. Wait for it, or fast typing lands in the wrong place.
        if (width < 1280) await page.waitForFunction(() => document.activeElement.id === "tz-results");
        if (/schedule/.test(String(name))) {
          await page.getByLabel("Batch schedule", { exact: true }).fill(BATCH);
          await page.getByText("5 events: 3 converted, 3 to review").waitFor();
          for (const summary of await results(page).locator("summary").all()) await summary.click();
        }
        const label = `${width} ${mode} ${name}`;
        await noOverflow(page, label);
        if ([320, 768, 1440].includes(width)) await axe(page, label);
        if (shots) await page.locator("#tz-workspace").screenshot({ path: path.join(shots, `${width}-${mode}-${String(name).replace(/\W+/g, "")}.png`) });
      }
    }
    const small = await page.evaluate(() => [...document.querySelectorAll("#tz-workspace button, #tz-workspace a, #tz-workspace summary")].filter((node) => { const box = node.getBoundingClientRect(); return box.width > 0 && (box.width < 24 || box.height < 24); }).map((node) => node.outerHTML.slice(0, 120)));
    assert.deepEqual(small, []);
  }, { viewport: { width, height: width < 700 ? 780 : 900 } });
}

test("works by keyboard, with visible focus that is never covered", async (page) => {
  await open(page);
  await task(page, /Convert time/).focus();
  const seen = new Set();
  for (let step = 0; step < 45; step++) {
    await page.keyboard.press("Tab");
    const state = await page.evaluate(() => {
      const node = document.activeElement;
      if (!node?.closest("#tz-workspace")) return null;
      const box = node.getBoundingClientRect(), style = getComputedStyle(node);
      const target = node.closest("[class*=control]") ?? node;
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height / 2, 20));
      return { name: node.getAttribute("aria-label") || node.id || node.textContent.trim().slice(0, 40), covered: Boolean(top && !node.contains(top) && !top.contains(node) && !target.contains(top) && !top.closest("label")?.contains(node)) && !/picker-indicator/.test(top?.className ?? ""), visible: style.outlineStyle !== "none" || style.boxShadow !== "none" || node.getAttribute("role") === "combobox" || node.type === "radio", by: top?.outerHTML.slice(0, 80), focusVisible: node.matches(":focus-visible"), type: node.type, position: getComputedStyle(document.querySelector("#tz-inputs > .sticky")).position, y: [Math.round(box.top), innerHeight] };
    });
    if (!state) break;
    seen.add(state.name);
    assert(state.visible, `No visible focus: ${state.name}`);
    assert(!state.covered, `Focus is covered: ${JSON.stringify(state)}`);
  }
  assert(seen.size > 20, `Only reached ${[...seen]}`);
}, { viewport: { width: 375, height: 780 }, notWebkit: true });

test("page information for search engines is in place", async (page) => {
  const response = await page.goto(url, { waitUntil: "load" });
  const html = await response.text();
  assert.equal(response.status(), 200);
  assert.match(html, /<title>Time Zone Converter[^<]*<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]{70,170}"/);
  assert.match(html, /<link rel="canonical" href="https?:\/\/[^"]+\/tools\/timezone-converter"/);
  assert(!/<meta name="robots" content="[^"]*noindex/.test(html) || /vercel\.app/.test(origin));
  assert.equal(await page.locator("h1").count(), 1);
  const data = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("");
  assert.match(data, /WebApplication/);
  for (const text of ["How to use the studio", "When the clocks change", "Accuracy and privacy", "What are you planning?"]) assert(html.includes(text), text);
  const sitemap = await (await page.request.get(new URL("/sitemap.xml", origin).href)).text();
  assert(sitemap.includes("/tools/timezone-converter</loc>"));
});

const launch = { executablePath: engine === "chromium" ? process.env.QA_CHROMIUM || process.env.CHROMIUM_PATH || undefined : undefined, channel: process.env.QA_CHANNEL || undefined };
const browser = await playwright[engine].launch(launch);
const filter = process.env.QA_CASE ? new RegExp(process.env.QA_CASE, "i") : null;
const queue = cases.filter(({ name, options }) => (!filter || filter.test(name)) && !(options.chromiumOnly && engine !== "chromium") && !(options.notWebkit && engine === "webkit"));
const count = queue.length;
let failed = 0;
async function worker() {
  for (let item = queue.shift(); item; item = queue.shift()) {
    const { name, run, options } = item;
    const context = await browser.newContext({ viewport: options.viewport ?? { width: 1440, height: 900 }, timezoneId: options.timezoneId ?? "Asia/Gaza", locale: "en-US", acceptDownloads: true, ...(engine === "chromium" ? { permissions: ["clipboard-read", "clipboard-write"] } : {}) });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error" && /hydrat|React|Uncaught/i.test(message.text())) errors.push(message.text()); });
    try {
      const note = await run(page);
      assert.deepEqual(errors, [], "Page errors");
      console.log(`PASS ${name}${note ? ` (${note})` : ""}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}\n     ${String(error.message).split("\n").slice(0, 14).join("\n     ")}`);
    } finally {
      await context.close();
    }
  }
}
await Promise.all(Array.from({ length: Number(process.env.QA_WORKERS ?? 4) }, worker));
await browser.close();
console.log(`${engine}: ${count - failed} of ${count} passed`);
process.exit(failed ? 1 : 0);
