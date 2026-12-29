/** Run against a local production server: QA_ORIGIN=http://127.0.0.1:3100 npm run qa:pomodoro
 * QA_BROWSERS picks engines (default "chromium"; e.g. "chromium,firefox,webkit").
 * QA_CASE filters by name. QA_SCREENSHOTS writes screenshots to an existing directory.
 * Time is simulated, so a 25 minute session takes a moment.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AxeBuilder } from "@axe-core/playwright";
import JSZip from "jszip";
import * as playwright from "playwright";

const url = new URL("/tools/pomodoro-timer", process.env.QA_ORIGIN ?? "http://127.0.0.1:3100").href;
const engines = (process.env.QA_BROWSERS ?? "chromium").split(",");
const only = process.env.QA_CASE ? new RegExp(process.env.QA_CASE, "i") : null;
const shots = process.env.QA_SCREENSHOTS;
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const NOW = new Date("2026-12-29T10:00:00+02:00");
const V3 = "darma:pomodoro:v3:";
const MIN = 60_000;

const button = (page, name) => page.getByRole("button", { name, exact: true });
const time = (page) => page.getByTestId("pomo-time").first().innerText();
const saved = (page, name) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.data, V3 + name);
const isWebKit = (page) => page.context().browser().browserType().name() === "webkit";
/** Playwright's simulated clock hangs WebKit on Windows, so there only the date moves and timers stay real. */
async function shift(page, ms) {
  await page.evaluate((by) => window.__shift(by), ms);
  await new Promise((done) => setTimeout(done, 1200));
}
const forward = (page, ms) => (isWebKit(page) ? shift(page, ms) : page.clock.runFor(ms));
/** Jumps ahead the way a sleeping or closed page does: timers fire once at most. */
const jump = (page, ms) => (isWebKit(page) ? shift(page, ms) : page.clock.fastForward(ms));

async function open(browser, { init, clock = NOW, goto = url, ...options } = {}) {
  const context = await browser.newContext({ timezoneId: "Asia/Hebron", locale: "en-GB", acceptDownloads: true, viewport: { width: 1366, height: 768 }, ...options });
  if (browser.browserType().name() === "webkit") {
    await context.addInitScript((base) => {
      if (!location.protocol.startsWith("http")) return;
      const RealDate = Date, save = Storage.prototype.setItem;
      const skew = () => base + Number(localStorage.getItem("qa-skew") ?? 0);
      window.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : [RealDate.now() + skew()])); } static now() { return RealDate.now() + skew(); } };
      window.__shift = (ms) => save.call(localStorage, "qa-skew", String(Number(localStorage.getItem("qa-skew") ?? 0) + ms));
    }, clock.getTime() - Date.now());
  } else await context.clock.install({ time: clock });
  await context.addInitScript(() => {
    window.__tones = 0;
    const real = window.AudioContext?.prototype.createOscillator;
    if (real) window.AudioContext.prototype.createOscillator = function (...args) { window.__tones++; return real.apply(this, args); };
  });
  if (init) await context.addInitScript(init.fn, init.arg);
  const errors = [];
  const newPage = async (address = goto) => {
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error" && /hydrat|react/i.test(message.text())) errors.push(message.text()); });
    await page.goto(address, { waitUntil: "domcontentloaded", timeout: 45_000 });
    // React has taken over once the shared store has a listener attached.
    await page.waitForFunction(() => Object.keys(document.querySelector("[data-pomo-start]") ?? {}).some((key) => key.startsWith("__react")));
    // Effects run a moment later, and the page fades in on the simulated clock.
    await new Promise((done) => setTimeout(done, 300));
    await forward(page, 1500);
    return page;
  };
  return { context, errors, newPage, page: await newPage() };
}

const entry = (i, extra = {}) => {
  const end = NOW.getTime() - i * 11 * 60 * MIN - 5 * MIN;
  return { id: `old-${i}`, phase: "focus", task: i % 2 ? "Essay draft" : "Maths", startedAt: new Date(end - 25 * MIN).toISOString(), endedAt: new Date(end).toISOString(), plannedSeconds: 1500, elapsedSeconds: 1500, status: "completed", ...extra };
};
const seed = (count) => ({
  fn: ({ key, entries }) => { if (!localStorage.getItem("seeded")) { localStorage.setItem("seeded", "1"); localStorage.setItem(key, JSON.stringify({ version: 3, data: entries })); } },
  arg: { key: `${V3}history`, entries: Array.from({ length: count }, (_, i) => entry(i)) },
});

async function axe(page, label) {
  // Colour transitions would otherwise be measured half way through.
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  // The site fades each page in. Wait until it is fully there.
  for (let i = 0; i < 40 && await page.evaluate(() => { for (let el = document.querySelector("[data-pomo-start]"); el; el = el.parentElement) if (getComputedStyle(el).opacity !== "1") return true; return false; }); i++) {
    await forward(page, 100);
    await new Promise((done) => setTimeout(done, 50));
  }
  const { violations } = await new AxeBuilder({ page }).include("#tool-workspace").withTags(AXE_TAGS).analyze();
  assert.deepEqual(violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => [n.target, n.failureSummary]) })), [], `axe: ${label}`);
}

async function overflow(page, label) {
  const problem = await page.evaluate(() => {
    const root = document.querySelector("dialog[open]") ?? document.getElementById("tool-workspace");
    const limit = document.documentElement.clientWidth + 1;
    if (document.documentElement.scrollWidth > limit) return `page is ${document.documentElement.scrollWidth}px wide`;
    if (root.scrollWidth > root.clientWidth + 1) return `${root.tagName} scrolls sideways`;
    const out = [...root.querySelectorAll("*")].find((el) => { const box = el.getBoundingClientRect(); return box.width && box.right > limit && !el.closest(".sr-only"); });
    return out ? `${out.tagName} ${out.textContent.slice(0, 40)}` : null;
  });
  assert.equal(problem, null, `${label}: ${problem}`);
}

const cases = {
  async "first screen"(browser) {
    for (const [width, height] of [[1366, 768], [390, 844], [1440, 900]]) {
      const { page, context, errors } = await open(browser, { viewport: { width, height } });
      const box = await button(page, "Start focus").boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= height, `Start is not in the first screen at ${width}x${height}: ${JSON.stringify(box)}`);
      if (shots) await page.screenshot({ path: `${shots}/first-${width}.png` });
      assert.deepEqual(errors, []);
      await context.close();
    }
  },

  async layout(browser) {
    const { page, context, errors } = await open(browser, { init: seed(30) });
    await page.locator("#pomo-new-task").fill("A long task name that goes on for a while to test wrapping in narrow places, supercalifragilisticexpialidocious");
    await button(page, "Add task").click();
    for (const [width, height] of [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [844, 390], [683, 384]]) {
      await page.setViewportSize({ width, height });
      await overflow(page, `page ${width}`);
      const small = await page.locator("#tool-workspace").evaluate((root) => [...root.querySelectorAll("button, select, summary, input:not([type=hidden], [type=file])")]
        .filter((el) => el.getClientRects().length && !el.matches("[type=checkbox], [type=radio]")).map((el) => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.height < 40 || box.width < 40).map(({ el }) => el.textContent || el.id));
      assert.deepEqual(small, [], `small touch targets at ${width}`);
      if (shots && [320, 390, 1366].includes(width)) await page.screenshot({ path: `${shots}/page-${width}.png`, fullPage: true });
      await button(page, "Settings").click();
      await overflow(page, `settings ${width}`);
      if (shots && [390, 1366].includes(width)) await page.screenshot({ path: `${shots}/settings-${width}.png` });
      await page.keyboard.press("Escape");
      await button(page, "Focus view").click();
      await overflow(page, `focus view ${width}`);
      assert.deepEqual(await page.locator("[data-pomo-focus-view]").evaluate((el) => { const { top, left, bottom } = el.getBoundingClientRect(); return [top, left, bottom === window.innerHeight]; }), [0, 0, true]);
      const start = page.locator("dialog [data-pomo-start]");
      await start.scrollIntoViewIfNeeded();
      const box = await start.boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= height, `Focus view start is out of reach at ${width}x${height}`);
      if (shots && [390, 844, 1366].includes(width)) await page.screenshot({ path: `${shots}/focus-${width}.png` });
      await page.keyboard.press("Escape");
    }
    assert.deepEqual(errors, []);
    await context.close();
  },

  async accessibility(browser) {
    for (const mode of ["light", "dark"]) {
      const { page, context } = await open(browser, { init: seed(12), viewport: { width: mode === "light" ? 1366 : 390, height: 844 } });
      await page.evaluate((value) => document.documentElement.setAttribute("data-mode", value), mode);
      await axe(page, `${mode} idle`);
      await page.locator("#pomo-new-task").fill("Read chapter two");
      await button(page, "Add task").click();
      await button(page, "Start focus").click();
      await button(page, "Show all 16 presets").click();
      await page.getByText("Show these values as a table").click();
      await axe(page, `${mode} running with everything open`);
      await button(page, "Reset").click();
      await axe(page, `${mode} question`);
      await button(page, "Keep going").click();
      await button(page, "Settings").click();
      for (const theme of ["Forest calm", "Ocean mist", "Sunrise", "Night desk"]) await page.getByLabel(theme).check();
      await page.getByRole("spinbutton", { name: "Focus" }).fill("999");
      await axe(page, `${mode} settings with an error`);
      await page.keyboard.press("Escape");
      await button(page, "Focus view").click();
      await axe(page, `${mode} focus view`);
      if (shots) await page.screenshot({ path: `${shots}/night-focus-${mode}.png` });
      await context.close();
    }
  },

  async "session and guards"(browser) {
    const { page, context, errors } = await open(browser);
    const sent = [];
    page.on("request", (request) => { if (/Secret/.test(`${request.url()} ${request.postData() ?? ""}`)) sent.push(request.url()); });
    await page.locator("#pomo-new-task").fill("Secret essay");
    await page.keyboard.press("Enter");
    await button(page, "Start focus").click();
    await forward(page, 5 * MIN);
    assert.match(await time(page), /^20:0[01]$/);
    assert.match(await page.title(), /^20:0[01] · Focus/);
    const before = await saved(page, "session");

    // The confirmed fault in the previous version: a preset ended the session.
    await page.getByRole("button", { name: /^Deep work/ }).click();
    assert.match(await time(page), /^(20:0[01]|19:5\d)$/);
    assert.deepEqual(await saved(page, "session"), before);
    await page.getByText(/Your current session keeps going/).waitFor();
    assert.equal((await saved(page, "settings")).activeTaskId, before.taskId);
    assert.equal(await page.getByTestId("pomo-goal").innerText(), "0 of 4 sessions");

    for (const name of ["Reset", "Skip", "Short break"]) {
      // By keyboard: Safari does not focus a button that is clicked.
      await button(page, name).first().focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => document.activeElement.textContent), "Keep going");
      await page.keyboard.press("Escape");
      assert.equal(await page.evaluate(() => document.activeElement.textContent), name, "focus returns to the button");
      assert.deepEqual(await saved(page, "session"), before);
    }

    await button(page, "Pause").click();
    await forward(page, 7 * MIN);
    assert.match(await time(page), /^(20:0[01]|19:5\d)$/);
    await button(page, "Resume").click();

    // A question left open does not act on the next session.
    await button(page, "Skip").click();
    await forward(page, 20 * MIN + 1500);
    await page.getByTestId("pomo-last").getByText("Focus finished.").waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.match(await page.getByTestId("pomo-announcer").innerText(), /Focus finished\. Short break is ready/);
    assert.equal(await time(page), "10:00", "the new preset's break");
    assert.match(await page.title(), /^Focus finished/);
    assert.match(await page.getByTestId("pomo-today").innerText(), /25 min/);
    assert.equal((await saved(page, "history")).length, 1);
    assert.equal((await saved(page, "history"))[0].task, "Secret essay");

    await button(page, "Skip").click();
    assert.equal((await saved(page, "history")).length, 1, "passing over a break that never started is not recorded");
    await button(page, "Start focus").click();
    await forward(page, 2 * MIN);
    await button(page, "Skip").click();
    await button(page, "Skip to the break").click();
    const history = await saved(page, "history");
    assert.equal(history[0].status, "skipped");
    assert.ok(history[0].elapsedSeconds >= 119 && history[0].elapsedSeconds <= 124, String(history[0].elapsedSeconds));
    assert.equal(await page.getByTestId("pomo-goal").innerText(), "1 of 4 sessions");
    assert.deepEqual(sent, [], "task names must never leave the browser");
    assert.deepEqual(errors, []);
    await context.close();
  },

  async "coming back"(browser) {
    const { page, context, errors, newPage } = await open(browser);
    await button(page, "Start focus").click();
    await forward(page, 5 * MIN);
    await page.reload();
    await forward(page, 1000);
    assert.match(await time(page), /^19:5\d$/);
    await button(page, "Pause").click();
    const paused = await time(page);
    await page.close();
    let next = await newPage();
    await forward(next, 1000);
    assert.equal(await time(next), paused);
    await button(next, "Resume").click();
    await next.goto(new URL("/tools", url).href, { waitUntil: "domcontentloaded" });
    await jump(next, 3 * 60 * MIN);
    await next.goto(url, { waitUntil: "domcontentloaded" });
    await forward(next, 1500);
    await next.getByText(/Focus finished at .*, while you were away/).waitFor();
    assert.equal((await saved(next, "history")).length, 1);
    assert.equal((await saved(next, "session")).status, "idle");
    await button(next, "I was not working. Do not count it.").click();
    assert.deepEqual(await saved(next, "history"), []);
    // Asleep with the page open.
    await button(next, "Start break").click();
    await jump(next, 40 * MIN);
    await forward(next, 1500);
    assert.equal((await saved(next, "history")).length, 1);
    assert.deepEqual(errors, []);
    await context.close();
  },

  async "two tabs"(browser) {
    const { page: a, context, errors, newPage } = await open(browser);
    const b = await newPage();
    await button(a, "Start focus").click();
    await button(b, "Pause").waitFor();
    await button(b, "Pause").click();
    await button(a, "Resume").waitFor();
    await button(a, "Resume").click();
    await button(b, "Pause").waitFor();
    await b.locator("#pomo-new-task").fill("From the second tab");
    await button(b, "Add task").click();
    await a.getByRole("list", { name: "Open tasks" }).getByText("From the second tab").first().waitFor();
    await Promise.all([forward(a, 25 * MIN + 3000), forward(b, 25 * MIN + 3000)]);
    for (const page of [a, b]) await page.getByTestId("pomo-last").getByText("Focus finished.").waitFor();
    assert.equal((await saved(a, "history")).length, 1);
    if (browser.browserType().name() === "chromium") assert.deepEqual([await a.evaluate(() => window.__tones), await b.evaluate(() => window.__tones)], [3, 0], "one chime, from the tab where Start was pressed");
    assert.deepEqual(errors, []);
    await context.close();
  },

  async "moving from the previous version"(browser) {
    const old = Array.from({ length: 200 }, (_, i) => entry(i));
    const settings = { config: { focusMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 25, sessionsBeforeLongBreak: 3, autoStartBreaks: false, autoStartFocus: false, soundEnabled: true, volume: 0.3, notificationsEnabled: false }, task: "My thesis", targetSessions: 6 };
    const { page, context, errors } = await open(browser, { init: { fn: ({ old, settings }) => { if (localStorage.length) return; localStorage.setItem("darma:pomodoro:v2:history", JSON.stringify(old)); localStorage.setItem("darma:pomodoro:v2:settings", JSON.stringify(settings)); }, arg: { old, settings } } });
    assert.equal(await time(page), "50:00");
    assert.equal((await saved(page, "history")).length, 200);
    assert.equal(await page.getByLabel("Working on").locator("option:checked").innerText(), "My thesis");
    assert.match(await page.getByTestId("pomo-goal").innerText(), /of 6 sessions/);
    await page.reload();
    assert.equal((await saved(page, "history")).length, 200);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("darma:pomodoro:v2:history")).length), 200);
    assert.deepEqual(errors, []);
    await context.close();
  },

  async "damaged or blocked storage"(browser) {
    const damaged = await open(browser, { init: { fn: (key) => localStorage.setItem(key, '{"version":3,"data":[null,{"id":"x"}]}'), arg: `${V3}history` } });
    await damaged.page.getByText(/could not be read/).waitFor();
    const [file] = await Promise.all([damaged.page.waitForEvent("download"), button(damaged.page, "Download original").click()]);
    assert.match(await readFile(await file.path(), "utf8"), /version/);
    assert.deepEqual(damaged.errors, []);
    await damaged.context.close();
    const blocked = await open(browser, { init: { fn: () => { Storage.prototype.setItem = () => { throw new DOMException("no", "QuotaExceededError"); }; } } });
    await blocked.page.getByText(/not letting the page save/).waitFor();
    await button(blocked.page, "Start focus").click();
    await forward(blocked.page, 25 * MIN + 1500);
    await blocked.page.getByTestId("pomo-last").getByText("Focus finished.").waitFor();
    assert.match(await blocked.page.getByTestId("pomo-today").innerText(), /25 min/);
    assert.deepEqual(blocked.errors, []);
    await blocked.context.close();
  },

  async shortcuts(browser) {
    const { page, context } = await open(browser);
    const status = async () => (await saved(page, "session"))?.status ?? "idle";
    const clear = () => page.evaluate(() => document.activeElement.blur());
    await clear();
    await page.keyboard.press("Space");
    assert.equal(await status(), "running");
    for (const keys of ["Control+s", "Alt+r", "Shift+S"]) { await page.keyboard.press(keys); assert.equal(await page.locator("dialog[open]").count(), 0, keys); }
    await page.locator("#pomo-new-task").pressSequentially("s r f");
    assert.equal(await page.locator("#pomo-new-task").inputValue(), "s r f");
    assert.equal(await page.locator("dialog[open]").count(), 0);
    // Letters still work after using a button. The space bar presses that button.
    await button(page, "Pause").focus();
    await page.keyboard.press("s");
    await button(page, "Keep going").waitFor();
    await page.locator("dialog[open] h2").click();
    await page.keyboard.press("r");
    assert.equal(await page.locator("dialog[open]").count(), 1);
    await button(page, "Keep going").click();
    await clear();
    await page.keyboard.press("f");
    await page.locator("[data-pomo-focus-view]").waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.hasAttribute("data-pomo-start")), true);
    await page.keyboard.press("Enter");
    assert.equal(await status(), "paused");
    // Tab stays inside Focus view.
    for (let i = 0; i < 15; i++) { await page.keyboard.press("Tab"); assert.ok(await page.evaluate(() => !!document.activeElement.closest("dialog"))); }
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("[data-pomo-focus-view]").count(), 0);
    assert.equal(await status(), "paused");
    await page.getByRole("link", { name: "Tools", exact: true }).first().focus();
    await page.keyboard.press("s");
    assert.equal(await page.locator("dialog[open]").count(), 0, "the rest of the site is left alone");
    await button(page, "Settings").click();
    await page.getByLabel(/^Keyboard shortcuts/).uncheck();
    await page.keyboard.press("Escape");
    await clear();
    await page.keyboard.press("Space");
    assert.equal(await status(), "paused", "shortcuts can be turned off");
    await context.close();
  },

  async "focus view"(browser, engine) {
    const { page, context, errors } = await open(browser, { init: { fn: () => {
      window.__locks = { asked: 0, released: 0 };
      Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => { window.__locks.asked++; const lock = { released: false, release: async () => { lock.released = true; window.__locks.released++; } }; return lock; } } });
    } } });
    await button(page, "Settings").click();
    await page.getByLabel(/^Keep the screen on/).check();
    await page.getByLabel(/^Show seconds/).uncheck();
    await page.keyboard.press("Escape");
    assert.equal(await time(page), "25 min");
    await button(page, "Start focus").click();
    await button(page, "Focus view").click();
    assert.deepEqual(await page.evaluate(() => window.__locks), { asked: 1, released: 0 });
    if (engine === "chromium") {
      await button(page, "Full screen").click();
      await button(page, "Leave full screen").waitFor();
      await button(page, "Skip").last().click();
      await button(page, "Keep going").click();
      await button(page, "Leave full screen").click();
      await button(page, "Full screen").waitFor();
    }
    // Settings and Focus view are windows, so results must be announced inside them.
    await forward(page, 25 * MIN + 1500);
    await page.locator("dialog").getByText(/Focus finished\. Short break is ready/).waitFor({ state: "attached" });
    assert.deepEqual(await page.evaluate(() => window.__locks), { asked: 1, released: 1 });
    await button(page, "Close").click();
    assert.deepEqual(errors, []);
    await context.close();
  },

  async "tasks and presets"(browser) {
    const { page, context, errors } = await open(browser);
    await page.locator("#pomo-new-task").fill("Draft");
    await page.getByLabel("Planned focus sessions").selectOption("2");
    await button(page, "Add task").click();
    await button(page, "Start focus").click();
    await forward(page, 25 * MIN + 1500);
    await page.getByText("1 of 2 sessions").waitFor();
    await button(page, "Edit Draft").click();
    await page.locator("#pomo-edit-title").fill("Final");
    await button(page, "Save task").click();
    await page.getByRole("list", { name: "Open tasks" }).getByText("Final").first().waitFor();
    assert.equal((await saved(page, "history"))[0].task, "Draft");
    await page.getByRole("checkbox", { name: /Final/ }).click();
    await page.waitForFunction(() => document.activeElement.id === "pomo-tasks-title");
    await page.getByText("Done (1)").waitFor();

    await button(page, "Save my own").click();
    await button(page, "Save preset").click();
    await page.getByText("Give the preset a name.").waitFor();
    await page.locator("#pomo-preset-name").fill("Mine");
    await page.getByLabel("Focus minutes").fill("33");
    await button(page, "Save preset").click();
    await page.getByRole("button", { name: /^Mine/ }).click();
    assert.equal((await saved(page, "settings")).config.focusMinutes, 33);
    await button(page, "Duplicate Mine").click();
    await button(page, "Save preset").click();
    assert.equal((await saved(page, "presets")).length, 2);
    await button(page, "Delete Mine copy").click();
    await button(page, "Delete preset").click();
    assert.equal((await saved(page, "presets")).length, 1);
    await page.getByRole("button", { name: /^Deep work/ }).click();
    assert.equal((await saved(page, "settings")).targetSessions, 4);
    await button(page, "Use those too").click();
    assert.equal((await saved(page, "settings")).targetSessions, 3);
    await page.reload();
    await page.getByRole("button", { name: /^Mine/ }).waitFor();
    assert.equal(await page.getByRole("button", { name: /^Deep work/ }).getAttribute("aria-pressed"), "true");
    assert.deepEqual(errors, []);
    await context.close();
  },

  async "history and files"(browser) {
    const { page, context, errors } = await open(browser, { init: seed(60) });
    const get = async (name) => {
      const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
      return { name: file.suggestedFilename(), data: await readFile(await file.path()), path: await file.path() };
    };
    const summary = page.getByTestId("pomo-history-summary");
    const week = await summary.innerText();
    await page.getByLabel("Period").selectOption("30");
    assert.match(await summary.innerText(), /25 h of focus in 60 finished sessions/);
    assert.notEqual(week, await summary.innerText());
    await page.getByLabel("Task name").fill("essay");
    assert.match(await summary.innerText(), /30 finished sessions/);
    const csv = await get(/^Download these/);
    assert.equal(csv.data.toString().split("\n").length, 31);
    await page.getByLabel("Task name").fill("");
    await page.getByLabel("Period").selectOption("custom");
    await page.getByText("Choose a first and a last date.").waitFor();
    await page.getByLabel("From", { exact: true }).fill("2026-12-28");
    await page.getByLabel("To", { exact: true }).fill("2026-12-28");
    assert.match(await summary.innerText(), /3 finished sessions/);
    await page.getByRole("button", { name: /^Delete (Maths|Essay)/ }).first().click();
    await button(page, "Delete session").click();
    assert.equal((await saved(page, "history")).length, 59);
    await page.waitForFunction(() => document.activeElement.id === "pomo-history-title");

    await page.getByText("More export formats").click();
    assert.match((await get("Summary (Markdown)")).data.toString(), /^# Pomodoro focus report/);
    const report = JSON.parse((await get("Report (JSON)")).data);
    assert.equal(report.history.length, 59);
    assert.match((await get("Timer code (JavaScript)")).data.toString(), /startCountdown/);
    const pack = await JSZip.loadAsync((await get("Everything (ZIP)")).data, { checkCRC32: true });
    assert.deepEqual(Object.keys(pack.files).sort(), ["README.md", "drift-resistant-timer.js", "pomodoro-history.csv", "pomodoro-report.json", "pomodoro-summary.md"]);

    await button(page, "Settings").click();
    const backup = await get("Download backup");
    await button(page, "Delete everything").click();
    await button(page, "Delete everything").last().click();
    assert.equal(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("darma:pomodoro")).length), 0);
    const input = page.locator("input[type=file]");
    await input.setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{oops") });
    await page.getByText(/could not be read/).waitFor();
    await input.setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: backup.data });
    await page.getByText(/This backup has 59 sessions/).waitFor();
    await button(page, "Replace what I have").click();
    await page.getByText("Backup restored.").waitFor();
    assert.equal((await saved(page, "history")).length, 59);
    await page.keyboard.press("Escape");
    await button(page, "Clear history").click();
    await button(page, "Clear history").last().click();
    assert.deepEqual(await saved(page, "history"), []);
    assert.deepEqual(errors, []);
    await context.close();
  },

  async "alerts and sharing"(browser, engine) {
    const { page, context, errors, newPage } = await open(browser, { init: { fn: () => {
      window.__notes = [];
      class Fake { constructor(title, options) { window.__notes.push([title, options.body]); } static permission = "default"; static async requestPermission() { return (Fake.permission = "granted"); } close() {} }
      window.Notification = Fake;
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => { window.__copied = text; } } });
    } } });
    assert.equal(await page.evaluate(() => window.__tones), 0, "no sound before a click");
    await button(page, "Settings").click();
    await button(page, "Turn on notifications").click();
    await page.getByLabel(/^Show a notification/).waitFor();
    if (engine === "chromium") {
      for (const [sound, tones] of [["bell", 3], ["wood", 3], ["classic", 2], ["chime", 3]]) {
        await page.getByRole("combobox", { name: /^Sound/ }).selectOption(sound);
        const before = await page.evaluate(() => window.__tones);
        await button(page, "Hear it").click();
        assert.equal(await page.evaluate(() => window.__tones) - before, tones, sound);
      }
    }
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Sound", exact: true }).click();
    const quiet = await page.evaluate(() => window.__tones);
    await button(page, "Start focus").click();
    await forward(page, 25 * MIN + 1500);
    await page.getByTestId("pomo-last").getByText("Focus finished.").waitFor();
    assert.deepEqual(await page.evaluate(() => window.__notes), [["Focus finished", "Short break is ready."]]);
    assert.equal(await page.evaluate(() => window.__tones), quiet, "sound off stays off");

    await page.getByRole("button", { name: /^Creative flow/ }).click();
    await button(page, "Copy link to this cycle").click();
    const link = await page.evaluate(() => window.__copied);
    assert.match(link, /#cycle=90-20-35-2$/);
    await page.evaluate(() => localStorage.clear());
    await page.close();
    const other = await newPage(`${url}#cycle=90-20-35-2`);
    assert.equal(await time(other), "25:00", "a link never changes the timer by itself");
    await button(other, "Use this cycle").click();
    assert.equal(await time(other), "1:30:00");
    assert.equal(new URL(other.url()).hash, "");
    assert.deepEqual(errors, []);
    await context.close();
  },

  async "clock and midnight"(browser) {
    const { page, context } = await open(browser, { clock: new Date("2026-12-29T23:50:00+02:00") });
    await button(page, "Start focus").click();
    await forward(page, 25 * MIN + 1500);
    await page.getByTestId("pomo-last").getByText("Focus finished.").waitFor();
    assert.match(await page.getByTestId("pomo-today").innerText(), /25 min/, "it counts on the day it ended");
    await jump(page, 24 * 60 * MIN);
    await forward(page, 31_000);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.getByTestId("pomo-today").getByText(/^0 min/).waitFor();
    await context.close();
  },

  async "high contrast and reduced motion"(browser, engine) {
    if (engine !== "chromium") return;
    const { page, context } = await open(browser, { forcedColors: "active", reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
    await button(page, "Start focus").click();
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => { const style = getComputedStyle(document.activeElement); return [style.outlineStyle, style.outlineWidth]; });
    assert.deepEqual(outline, ["solid", "3px"]);
    if (shots) await page.screenshot({ path: `${shots}/forced-colours.png` });
    await context.close();
  },

  async "search engines"(browser) {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(url);
    assert.equal(await page.locator("h1").count(), 1);
    assert.equal(await page.locator("h1").innerText(), "Pomodoro Timer");
    assert.match(await page.title(), /Pomodoro Timer/);
    assert.match(await page.locator("link[rel=canonical]").getAttribute("href"), /\/tools\/pomodoro-timer$/);
    assert.ok(await page.locator("meta[property='og:image']").count());
    const types = (await page.locator("script[type='application/ld+json']").allTextContents()).map((text) => JSON.parse(text)["@type"]);
    assert.ok(types.includes("WebApplication") && types.includes("BreadcrumbList"), String(types));
    await page.getByText("How to use it").waitFor();
    assert.equal(await time(page), "25:00", "the timer is in the first HTML");
    await context.close();
  },
};

let failed = 0;
for (const engine of engines) {
  const browser = await playwright[engine].launch();
  const queue = Object.entries(cases).filter(([name]) => !only || only.test(name));
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, run] = next;
      try {
        await run(browser, engine);
        console.log(`PASS ${engine} ${name}`);
      } catch (error) {
        failed++;
        console.error(`FAIL ${engine} ${name}\n${error.stack}`);
      }
    }
  }));
  await browser.close();
}
if (failed) process.exitCode = 1;
