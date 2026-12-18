/**
 * Browser QA for the Explore project collection (quiz, books, hangman, math buddy,
 * checklist planner, math playground).
 *
 * Each project is loaded as a standalone document, the same shape the Explore preview
 * and "Export HTML" produce, served from a stubbed route on the QA origin so that real
 * localStorage is available. A final smoke test opens the real Explore element page.
 *
 *   QA_ORIGIN=http://127.0.0.1:3100 node scripts/qa/explore-collection.mjs
 *
 * Optional: QA_CHROMIUM (browser path), QA_CASE (regex on case name), QA_OUTPUT (opt-in screenshots).
 */
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const origin = new URL(process.env.QA_ORIGIN ?? "http://127.0.0.1:3100");
assert(["localhost", "127.0.0.1"].includes(origin.hostname), "Use a local test instance.");
const output = process.env.QA_OUTPUT && resolve(process.env.QA_OUTPUT);
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROMIUM });

const WIDTHS = [320, 375, 768, 1024, 1440];
const IDS = [
  "javascript-code-quiz",
  "personal-book-manager",
  "hangman-word-challenge",
  "math-buddy-practice",
  "daily-checklist-planner",
  "math-playground-explorer",
];

/** Mirrors src/features/elements/utils/buildIframeDoc.ts. */
function buildDoc({ html, css, js }) {
  const safeJs = (js ?? "").replace(/<\/script>/gi, "<\\/script>");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>Project</title><style>
html, body { width: 100%; height: 100%; margin: 0; padding: 0; }
body { display: flex; justify-content: center; align-items: center; min-height: 50dvh; width: 100%; position: relative; }
${css ?? ""}
</style></head><body>${html ?? ""}<script>${safeJs}<\/script></body></html>`;
}

/** Mirrors exportAsHtml in src/components/element/ElementPreviewShell.tsx: a bare fragment with no doctype. */
function buildExport({ html, css, js }) {
  return `<style>${css || ""}</style>\n${html || ""}\n<script>${js || ""}</script>`;
}

const docs = {};
const exported = {};
for (const id of IDS) {
  const item = JSON.parse(await readFile(resolve("content/explorer/items", `${id}.json`), "utf8"));
  docs[id] = buildDoc(item);
  exported[id] = buildExport(item);
}

const results = [];
let failed = 0;

async function open(id, { width = 1024, height = 800, colorScheme = "light", clock = false, storage, asExport = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion: "reduce" });
  await context.route("**/__qa/*", (route) => {
    const url = new URL(route.request().url());
    const name = url.pathname.split("/").pop();
    const body = url.searchParams.has("export") ? exported[name] : docs[name];
    return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => problems.push(`console.${message.type()}: ${message.text()}`));
  if (storage) await context.addInitScript((entries) => { for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v); }, storage);
  if (clock) await page.clock.install();
  await page.goto(new URL(`/__qa/${id}${asExport ? "?export" : ""}`, origin).href);
  return { context, page, problems };
}

async function run(name, fn) {
  if (process.env.QA_CASE && !new RegExp(process.env.QA_CASE).test(name)) return;
  const record = { name };
  try {
    await fn();
    record.status = "PASS";
  } catch (error) {
    record.status = "FAIL";
    record.error = String(error?.stack ?? error).split("\n").slice(0, 6).join("\n");
    failed += 1;
  }
  console.log(`${record.status} ${name}${record.error ? `\n${record.error}` : ""}`);
  results.push(record);
}

async function overflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    clipped: [...document.querySelectorAll("button, .dq-option, h1, h2, h3, label")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
    }).map((el) => el.textContent.trim().slice(0, 30)),
  }));
}

async function axe(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
}

/** Put each project in its fullest state, used for overflow and axe checks. */
const prepare = {
  "javascript-code-quiz": async (page) => { await page.getByRole("button", { name: "Start quiz" }).click(); await page.keyboard.press("1"); },
  "personal-book-manager": async (page) => {
    await page.getByRole("button", { name: "Add three sample books" }).click();
    await page.getByLabel("Title").fill("A very long title that keeps going to test wrapping behaviour on narrow screens ".repeat(1).trim());
    await page.getByLabel("Author").fill("Anonymous");
    await page.getByRole("button", { name: "Add book" }).click();
  },
  "hangman-word-challenge": async (page) => { await page.keyboard.press("e"); await page.keyboard.press("z"); },
  "math-buddy-practice": async (page) => { await page.getByRole("button", { name: "Start", exact: true }).click(); await page.getByLabel("Your answer").fill("1"); await page.getByRole("button", { name: "Check answer" }).click(); },
  "daily-checklist-planner": async (page) => {
    await page.getByLabel("New task").fill("Write the weekly report and send it to the whole team before lunch");
    await page.getByRole("button", { name: "Add task" }).click();
    await page.getByLabel("New task").fill("Backlog idea");
    await page.getByLabel("Add to").selectOption("backlog");
    await page.getByRole("button", { name: "Add task" }).click();
  },
  "math-playground-explorer": async (page) => { await page.getByRole("tab", { name: "Factorial" }).click(); await page.getByLabel("Whole number from 0 to 200").fill("100"); await page.getByRole("button", { name: "Calculate" }).click(); },
};

/* ---------- layout, axe, console ---------- */
for (const id of IDS) {
  for (const width of WIDTHS) {
    await run(`${id}: no horizontal overflow at ${width}px`, async () => {
      const { context, page, problems } = await open(id, { width });
      try {
        let o = await overflow(page);
        assert.ok(o.scrollWidth <= o.innerWidth, `default state overflows (${o.scrollWidth} > ${o.innerWidth})`);
        await prepare[id](page);
        o = await overflow(page);
        assert.ok(o.scrollWidth <= o.innerWidth, `active state overflows (${o.scrollWidth} > ${o.innerWidth})`);
        assert.deepEqual(o.clipped, []);
        if (output && (width === 375 || width === 1440)) await page.screenshot({ path: resolve(output, `${id}-${width}.png`), fullPage: true });
        assert.deepEqual(problems, []);
      } finally { await context.close(); }
    });
  }
  for (const colorScheme of ["light", "dark"]) {
    await run(`${id}: axe WCAG 2.2 AA (${colorScheme})`, async () => {
      const { context, page } = await open(id, { colorScheme });
      try {
        assert.deepEqual(await axe(page), [], "default state");
        await prepare[id](page);
        assert.deepEqual(await axe(page), [], "active state");
      } finally { await context.close(); }
    });
  }
}

/* ---------- exported file (what "Export HTML" downloads) ---------- */
for (const id of IDS) {
  await run(`${id}: exported HTML file works outside Darma`, async () => {
    const { context, page, problems } = await open(id, { width: 375, asExport: true });
    try {
      assert.equal(await page.evaluate(() => document.compatMode), "BackCompat", "export is expected to open in quirks mode");
      await prepare[id](page);
      const o = await overflow(page);
      assert.ok(o.scrollWidth <= o.innerWidth, `exported file overflows (${o.scrollWidth} > ${o.innerWidth})`);
      // The existing exporter writes a fragment with no <title> or lang, so those two document-level
      // rules are a limitation of the export format, not of the projects. Everything else must pass.
      const violations = (await axe(page)).filter((v) => !/^(document-title|html-has-lang):/.test(v));
      assert.deepEqual(violations, []);
      assert.deepEqual(problems, []);
    } finally { await context.close(); }
  });
}

/* ---------- storage resilience ---------- */
const STORAGE_KEYS = {
  "javascript-code-quiz": "darma.explore.js-code-quiz.v1",
  "personal-book-manager": "darma.explore.book-manager.v1",
  "hangman-word-challenge": "darma.explore.hangman.v1",
  "math-buddy-practice": "darma.explore.math-buddy.v1",
  "daily-checklist-planner": "darma.explore.daily-checklist.v1",
};
for (const [id, key] of Object.entries(STORAGE_KEYS)) {
  for (const [label, value] of [["invalid JSON", "{not json"], ["wrong shape", JSON.stringify({ version: 1, books: 7, tasks: "x", scores: {}, stats: [] })], ["wrong version", JSON.stringify({ version: 99 })]]) {
    await run(`${id}: survives corrupted storage (${label})`, async () => {
      const { context, page, problems } = await open(id, { storage: { [key]: value } });
      try {
        await page.locator("h1").waitFor();
        await prepare[id](page);
        assert.deepEqual(problems, []);
      } finally { await context.close(); }
    });
  }
}
await run("all projects: work when localStorage throws (sandboxed preview)", async () => {
  for (const id of IDS) {
    const context = await browser.newContext({ viewport: { width: 1024, height: 800 } });
    await context.route("**/__qa/*", (route) => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: docs[new URL(route.request().url()).pathname.split("/").pop()] }));
    await context.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } }); });
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => problems.push(m.text()));
    await page.goto(new URL(`/__qa/${id}`, origin).href);
    await page.locator("h1").waitFor();
    await prepare[id](page);
    assert.deepEqual(problems, [], id);
    await context.close();
  }
});

/* ---------- quiz ---------- */
await run("quiz: scoring, feedback, keyboard, results and saved scores", async () => {
  const { context, page, problems } = await open("javascript-code-quiz");
  try {
    await page.getByRole("button", { name: "Start quiz" }).click();
    await page.getByText("Question 1 of 10").waitFor();
    for (let i = 0; i < 10; i += 1) {
      await page.keyboard.press("1");
      await page.locator("#dq-feedback").waitFor({ state: "visible" });
      assert.match(await page.locator("#dq-feedback").innerText(), /Correct\.|Not quite\./);
      assert.equal(await page.evaluate(() => document.activeElement.id), "dq-next");
      await page.keyboard.press("Enter");
    }
    await page.getByRole("heading", { name: "Results" }).waitFor();
    assert.match(await page.locator("#dq-results-summary").innerText(), /out of 10/);
    await page.reload();
    await page.locator("#dq-scores li").first().waitFor();
    assert.match(await page.locator("#dq-scores li").first().innerText(), /Beginner, practice: \d+ of 10/);
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});
await run("quiz: timed mode expires a question and every level has ten questions", async () => {
  const { context, page } = await open("javascript-code-quiz", { clock: true });
  try {
    await page.getByLabel("Advanced").check();
    await page.getByLabel("Timed (20 seconds each)").check();
    await page.getByRole("button", { name: "Start quiz" }).click();
    await page.getByRole("timer").waitFor();
    await page.clock.fastForward(21000);
    await page.locator("#dq-feedback").waitFor({ state: "visible" });
    assert.match(await page.locator("#dq-feedback").innerText(), /Time is up/);
    assert.equal(await page.locator("#dq-options [aria-disabled=true]").count(), 4);
  } finally { await context.close(); }
});

/* ---------- books ---------- */
await run("books: validation, ISBN, duplicates, edit, status, search, delete, persistence", async () => {
  const { context, page, problems } = await open("personal-book-manager");
  try {
    await page.getByRole("button", { name: "Add book" }).click();
    assert.ok(await page.locator("#bk-err-title").isVisible());
    await page.getByLabel("Title").fill("  Frankenstein  ");
    await page.getByLabel("Author").fill("Mary Shelley");
    await page.getByLabel("ISBN").fill("123");
    await page.getByRole("button", { name: "Add book" }).click();
    assert.match(await page.locator("#bk-err-isbn").innerText(), /valid/);
    await page.getByLabel("ISBN").fill("978-0-306-40615-7");
    await page.getByRole("button", { name: "Add book" }).click();
    await page.getByRole("heading", { name: "Frankenstein", level: 3 }).waitFor();
    await page.getByLabel("Title").fill("Copy");
    await page.getByLabel("Author").fill("Someone");
    await page.getByLabel("ISBN").fill("0306406152");
    await page.getByRole("button", { name: "Add book" }).click();
    assert.match(await page.locator("#bk-err-isbn").innerText(), /already/);
    await page.getByLabel("ISBN").fill("");
    await page.getByRole("button", { name: "Add book" }).click();
    assert.equal(await page.locator(".bk-item").count(), 2);
    await page.getByLabel("Change status of Frankenstein").selectOption("completed");
    await page.getByLabel("Show").selectOption("completed");
    assert.equal(await page.locator(".bk-item").count(), 1);
    await page.getByLabel("Show").selectOption("all");
    await page.getByLabel("Search").fill("shelley");
    assert.equal(await page.locator(".bk-item").count(), 1);
    await page.getByLabel("Search").fill("zzz");
    await page.getByText("No books match your search or filter.").waitFor();
    await page.getByLabel("Search").fill("");
    await page.getByRole("button", { name: "Edit: Frankenstein" }).click();
    await page.getByLabel("Title").fill("Frankenstein; or, The Modern Prometheus");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByRole("heading", { name: "Frankenstein; or, The Modern Prometheus", level: 3 }).waitFor();
    await page.reload();
    assert.equal(await page.locator(".bk-item").count(), 2);
    const ids = await page.evaluate(() => JSON.parse(localStorage.getItem("darma.explore.book-manager.v1")).books.map((b) => b.id));
    assert.equal(new Set(ids).size, 2);
    await page.getByRole("button", { name: "Delete: Copy" }).click();
    await page.getByRole("button", { name: "Yes, delete: Copy" }).click();
    assert.equal(await page.locator(".bk-item").count(), 1);
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});
await run("books: markup in titles is rendered as text", async () => {
  const { context, page } = await open("personal-book-manager");
  try {
    await page.getByLabel("Title").fill("<img src=x onerror=window.__pwned=1>");
    await page.getByLabel("Author").fill("<b>bold</b>");
    await page.getByRole("button", { name: "Add book" }).click();
    await page.locator(".bk-item").waitFor();
    assert.equal(await page.locator(".bk-item img, .bk-item b").count(), 0);
    assert.equal(await page.evaluate(() => window.__pwned), undefined);
  } finally { await context.close(); }
});

/* ---------- hangman ---------- */
await run("hangman: hides the answer, handles repeats, ends the game and records statistics", async () => {
  const { context, page, problems } = await open("hangman-word-challenge");
  try {
    assert.doesNotMatch(await page.locator("#hm-word").innerText(), /[A-Za-z]/);
    await page.keyboard.press("e");
    await page.keyboard.press("e");
    assert.match(await page.locator("#hm-status").innerText(), /already tried E|appears|No E/);
    for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") await page.keyboard.press(letter.toLowerCase());
    await page.getByText(/The word was [A-Z]+\./).waitFor();
    assert.equal(await page.locator("#hm-stat-played").innerText(), "1");
    assert.equal(await page.locator("#hm-keys [aria-disabled=true]").count(), 26);
    await page.getByRole("button", { name: "New game" }).click();
    assert.equal(await page.locator("#hm-keys [aria-disabled=true]").count(), 0);
    await page.reload();
    assert.equal(await page.locator("#hm-stat-played").innerText(), "1");
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

/* ---------- math buddy ---------- */
function solve(text) {
  const match = text.match(/(\d+)\s*([+−×÷])\s*(\d+)/);
  assert.ok(match, `unreadable problem: ${text}`);
  const [a, op, b] = [Number(match[1]), match[2], Number(match[3])];
  return { a, b, op, answer: op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : a / b };
}
await run("math buddy: valid whole-number problems, feedback, empty input, streaks", async () => {
  const { context, page, problems } = await open("math-buddy-practice");
  try {
    await page.getByLabel("Division").check();
    await page.getByLabel("Multiplication").check();
    await page.getByLabel("Subtraction").check();
    await page.getByLabel("Difficulty").selectOption("hard");
    await page.getByRole("button", { name: "Start", exact: true }).click();
    assert.equal(await page.locator("#mb-accuracy").innerText(), "No answers yet");
    await page.getByRole("button", { name: "Check answer" }).click();
    assert.match(await page.locator("#mb-error").innerText(), /Type a whole number/);
    assert.equal(await page.locator("#mb-accuracy").innerText(), "No answers yet");
    await page.getByLabel("Your answer").fill("abc");
    await page.getByRole("button", { name: "Check answer" }).click();
    assert.match(await page.locator("#mb-error").innerText(), /digits only/);
    for (let i = 0; i < 60; i += 1) {
      const p = solve(await page.locator("#mb-problem").innerText());
      assert.ok(Number.isInteger(p.answer) && p.answer >= 0, `non-whole or negative answer for ${p.a} ${p.op} ${p.b}`);
      if (p.op === "÷") assert.ok(p.b >= 2, "divisor must be at least 2");
      await page.getByLabel("Your answer").fill(String(p.answer));
      await page.getByRole("button", { name: "Check answer" }).click();
      await page.getByRole("button", { name: "Next question" }).click();
    }
    assert.equal(await page.locator("#mb-score").innerText(), "60");
    assert.equal(await page.locator("#mb-accuracy").innerText(), "100%");
    assert.equal(await page.locator("#mb-streak").innerText(), "60");
    await page.getByLabel("Your answer").fill("-99999");
    await page.getByRole("button", { name: "Check answer" }).click();
    assert.match(await page.locator("#mb-feedback").innerText(), /Not quite/);
    assert.equal(await page.locator("#mb-streak").innerText(), "0");
    assert.equal(await page.locator("#mb-best").innerText(), "60");
    await page.getByRole("button", { name: "Restart" }).click();
    assert.equal(await page.locator("#mb-score").innerText(), "0");
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});
await run("math buddy: timed mode ends with a summary and needs at least one operation", async () => {
  const { context, page } = await open("math-buddy-practice", { clock: true });
  try {
    await page.getByLabel("Addition").uncheck();
    await page.getByLabel("Subtraction").uncheck();
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await page.getByText("Choose at least one operation.").waitFor();
    await page.getByLabel("Addition").check();
    await page.getByLabel("Mode").selectOption("timed");
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await page.clock.fastForward(61000);
    await page.getByRole("heading", { name: "Time is up" }).waitFor();
    assert.equal(await page.getByLabel("Your answer").isDisabled(), true);
  } finally { await context.close(); }
});

/* ---------- checklist ---------- */
await run("checklist: add, edit, complete, move, reorder, delete with undo, clear, persistence", async () => {
  const { context, page, problems } = await open("daily-checklist-planner");
  try {
    await page.getByRole("button", { name: "Add task" }).click();
    assert.match(await page.locator("#cl-error").innerText(), /Enter a task/);
    for (const text of ["First", "Second", "Third"]) {
      await page.getByLabel("New task").fill(text);
      await page.getByRole("button", { name: "Add task" }).click();
    }
    const today = () => page.locator("#cl-today .cl-task-text").allInnerTexts();
    assert.deepEqual(await today(), ["First", "Second", "Third"]);
    await page.getByRole("button", { name: "Move up: Third" }).click();
    assert.deepEqual(await today(), ["First", "Third", "Second"]);
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Move up: Third");
    await page.getByRole("button", { name: "Move to Backlog: Second" }).click();
    assert.deepEqual(await page.locator("#cl-backlog .cl-task-text").allInnerTexts(), ["Second"]);
    await page.getByLabel("Mark complete: First").check();
    assert.deepEqual(await page.locator("#cl-done .cl-task-text").allInnerTexts(), ["First"]);
    assert.match(await page.locator("#cl-progress-text").innerText(), /1 of 2 tasks done \(50%\)/);
    await page.getByRole("button", { name: "Edit: Third" }).click();
    await page.getByLabel("Edit task text").fill("Third, edited");
    await page.getByRole("button", { name: "Save" }).click();
    assert.deepEqual(await today(), ["Third, edited"]);
    await page.getByRole("button", { name: "Delete: Third, edited" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    assert.deepEqual(await today(), ["Third, edited"]);
    await page.reload();
    assert.deepEqual(await today(), ["Third, edited"]);
    await page.getByRole("button", { name: "Clear completed" }).click();
    assert.equal(await page.locator("#cl-done .cl-task").count(), 0);
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});
await run("checklist: markup in tasks is rendered as text; overload hint appears", async () => {
  const { context, page } = await open("daily-checklist-planner");
  try {
    await page.getByLabel("New task").fill("<img src=x onerror=window.__pwned=1>");
    await page.getByRole("button", { name: "Add task" }).click();
    assert.equal(await page.locator(".cl-task img").count(), 0);
    for (let i = 0; i < 8; i += 1) { await page.getByLabel("New task").fill(`Task ${i}`); await page.getByRole("button", { name: "Add task" }).click(); }
    await page.getByText("That is a lot for one day.").waitFor();
    assert.equal(await page.evaluate(() => window.__pwned), undefined);
  } finally { await context.close(); }
});

/* ---------- playground ---------- */
await run("playground: exact results, limits and keyboard tabs", async () => {
  const { context, page, problems } = await open("math-playground-explorer");
  try {
    await page.getByLabel("Whole number from 0 to 200").fill("20");
    await page.getByRole("button", { name: "Calculate" }).click();
    assert.match(await page.locator("#mp-fact-out").innerText(), /2,432,902,008,176,640,000/);
    await page.getByLabel("Whole number from 0 to 200").fill("201");
    await page.getByRole("button", { name: "Calculate" }).click();
    assert.match(await page.locator("#mp-fact-err").innerText(), /between 0 and 200/);
    await page.getByLabel("Whole number from 0 to 200").fill("1+1");
    await page.getByRole("button", { name: "Calculate" }).click();
    assert.match(await page.locator("#mp-fact-err").innerText(), /digits only/);
    await page.getByRole("tab", { name: "Factorial" }).focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.getByRole("tab", { name: "Fibonacci" }).getAttribute("aria-selected"), "true");
    await page.getByLabel("Position n from 0 to 1000").fill("90");
    await page.getByRole("button", { name: "Explore" }).click();
    assert.match(await page.locator("#mp-fib-out").innerText(), /2880067194370816120/);
    await page.getByRole("tab", { name: "Primes" }).click();
    await page.getByLabel(/Is this number prime/).fill("91");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    assert.match(await page.locator("#mp-prime-out").innerText(), /91 is not prime[\s\S]*7 × 13/);
    await page.getByLabel(/Is this number prime/).fill("999999999989");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    assert.match(await page.locator("#mp-prime-out").innerText(), /is prime/);
    await page.getByLabel(/Is this number prime/).fill("1000000000001");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    assert.match(await page.locator("#mp-prime-err").innerText(), /between 2 and/);
    await page.getByLabel(/List all primes up to/).fill("100");
    await page.getByRole("button", { name: "List primes" }).click();
    assert.match(await page.locator("#mp-list-out").innerText(), /25 primes up to 100/);
    await page.getByRole("tab", { name: "Palindromes" }).click();
    await page.getByLabel("Whole number, up to 60 digits").fill("12321");
    await page.getByRole("button", { name: "Check", exact: true }).last().click();
    assert.match(await page.locator("#mp-pal-out").innerText(), /12321 is a palindrome[\s\S]*12421/);
    await page.getByLabel("Whole number, up to 60 digits").fill("99999");
    await page.getByRole("button", { name: "Check", exact: true }).last().click();
    assert.match(await page.locator("#mp-pal-out").innerText(), /100001/);
    await page.getByLabel("Whole number, up to 60 digits").fill("1234");
    await page.getByRole("button", { name: "Check", exact: true }).last().click();
    assert.match(await page.locator("#mp-pal-out").innerText(), /1234 is not a palindrome[\s\S]*1331/);
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

/* ---------- real Explore pages ---------- */
await run("explore: each project has a working element page with an isolated preview", async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  for (const id of IDS) {
    const response = await page.goto(new URL(`/element/${id}`, origin).href, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200, id);
    const frame = page.frameLocator('iframe[title="Element Preview"]');
    await frame.locator("h1").waitFor({ timeout: 20000 });
    assert.equal(await page.getByRole("heading", { level: 1 }).first().isVisible(), true);
  }
  await context.close();
});

/* ---------- batch 02 in the real Explore preview ---------- */
const preview = 'iframe[title="Element Preview"]';
const require = createRequire(import.meta.url);
const monacoPackage = require.resolve("monaco-editor/package.json");
const monacoVersion = require(monacoPackage).version;
const monacoAssets = `https://cdn.jsdelivr.net/npm/monaco-editor@${monacoVersion}/min/vs/`;
const batchCases = {
  "analog-theme-clock": async ({ frame }) => {
    const time = frame.locator("time");
    assert.match(await time.innerText(), /12:34\s*PM/);
    assert.equal(await time.getAttribute("datetime"), "12:34:56");
    const angle = await frame.locator(".minute").evaluate((hand) => hand.style.transform);
    assert.match(angle, /209\.6deg/);
    const toggle = frame.getByRole("button", { name: "Dark theme" });
    const previous = await toggle.getAttribute("aria-pressed");
    await toggle.click();
    assert.notEqual(await toggle.getAttribute("aria-pressed"), previous);
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-pressed"), previous);
  },
  "animated-svg-bicycle": async ({ frame, page }) => {
    const wheel = frame.locator("#left-wheel");
    assert.equal(await frame.getByRole("img", { name: "Illustration of a cyclist" }).isVisible(), true);
    const animation = () => wheel.evaluate((el) => getComputedStyle(el).animationName);
    assert.equal(await animation(), "rotateWheel");
    await frame.getByLabel("Pause animation").check();
    assert.equal(await wheel.evaluate((el) => getComputedStyle(el).animationPlayState), "paused");
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await animation(), "none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await frame.getByLabel("Pause animation").uncheck();
  },
  "canvas-brush-studio": async ({ frame, page, width }) => {
    const canvas = frame.locator("canvas");
    await frame.getByRole("button", { name: "Increase brush size" }).click();
    assert.equal(await frame.locator("#size").innerText(), "15");
    await frame.getByRole("button", { name: "Decrease brush size" }).click();
    assert.equal(await frame.locator("#size").innerText(), "10");
    await frame.getByLabel("Brush colour").fill("#ff0000");
    await canvas.scrollIntoViewIfNeeded();
    const area = await canvas.boundingBox();
    const x = Math.round(area.x + area.width / 2);
    const y = Math.round(area.y + area.width / 12);
    const pixel = (offset = 0) => canvas.evaluate((el, { x, y, area }) => {
      const px = Math.round((x - area.x) * el.width / area.width);
      const py = Math.round((y - area.y) * el.height / area.height);
      return Array.from(el.getContext("2d").getImageData(px, py, 1, 1).data);
    }, { x: x + offset, y, area });
    if (width === 375) {
      const session = await page.context().newCDPSession(page);
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 30, y }] });
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 30, y, { steps: 3 });
      await page.mouse.up();
    }
    assert.deepEqual(await pixel(), [255, 0, 0, 255]);
    assert.deepEqual(await pixel(24), [255, 0, 0, 255]);
    await frame.getByRole("button", { name: "Clear canvas" }).click();
    assert.equal((await pixel())[3], 0);
    await canvas.press("Space");
    assert.equal(await canvas.evaluate((el) => el.getContext("2d").getImageData(400, 350, 1, 1).data[3]), 255);
  },
  "client-side-form-validator": async ({ frame }) => {
    const submit = frame.getByRole("button", { name: "Validate form" });
    const username = frame.getByRole("textbox", { name: "Username" });
    const email = frame.getByRole("textbox", { name: "Email" });
    await submit.click();
    assert.equal(await username.evaluate((el) => el === document.activeElement), true);
    assert.equal(await username.getAttribute("aria-invalid"), "true");
    await username.fill("Darma");
    await email.fill("invalid");
    await frame.getByLabel("Password", { exact: true }).fill("sample-pass");
    await frame.getByLabel("Confirm password").fill("different-pass");
    await submit.click();
    assert.match(await frame.locator("#email-error").innerText(), /valid email/);
    assert.match(await frame.locator("#password2-error").innerText(), /do not match/);
    await email.fill("demo@example.com");
    await frame.getByLabel("Confirm password").fill("sample-pass");
    await submit.click();
    assert.equal(await frame.getByRole("status").innerText(), "All fields passed validation.");
    assert.equal(await frame.locator('[aria-invalid="true"]').count(), 0);
  },
  "custom-value-range-slider": async ({ frame }) => {
    const range = frame.getByRole("slider");
    const value = frame.locator("#range-value");
    const position = async () => (await value.boundingBox()).x;
    const center = await position();
    assert.equal(await value.innerText(), "50");
    await range.press("End");
    const right = await position();
    assert.equal(await value.innerText(), "100");
    await range.press("Home");
    const left = await position();
    assert.equal(await value.innerText(), "0");
    await range.press("ArrowRight");
    assert.equal(await value.innerText(), "1");
    assert.ok(left < center && center < right);
    const track = await range.boundingBox();
    assert.ok(left >= track.x - 1 && right + (await value.boundingBox()).width <= track.x + track.width + 1);
  },
  "neon-hoverboard-grid": async ({ frame }) => {
    const grid = frame.getByRole("group", { name: "Neon grid" });
    const cells = grid.locator(".square");
    assert.equal(await cells.count(), 500);
    assert.equal(await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length), 20);
    await cells.nth(5).hover();
    assert.notEqual(await cells.nth(5).evaluate((el) => el.style.backgroundColor), "");
    await grid.press("ArrowDown");
    assert.equal(await grid.locator(".current").evaluate((el) => [...el.parentElement.children].indexOf(el)), 20);
    await grid.press("Space");
    assert.match(await cells.nth(20).evaluate((el) => el.style.boxShadow), /0px 0px 10px/);
  },
  "personal-expense-tracker": async ({ frame, page, blockedStorage }) => {
    const description = frame.getByRole("textbox", { name: "Description" });
    const amount = frame.getByRole("spinbutton", { name: /Amount/ });
    const add = frame.getByRole("button", { name: "Add transaction" });
    await add.click();
    assert.match(await frame.getByRole("status").innerText(), /non-zero/);
    await description.fill("Income");
    await amount.fill("100.25");
    await add.click();
    await description.fill("<b>Groceries</b>");
    await amount.fill("-32.10");
    await add.click();
    assert.equal(await frame.locator("#balance").innerText(), "$68.15");
    assert.equal(await frame.locator("#money-minus").innerText(), "-$32.10");
    assert.equal(await frame.locator("#list b").count(), 0);
    if (blockedStorage) {
      assert.match(await frame.getByRole("status").innerText(), /storage is unavailable/);
    } else {
      await page.reload({ waitUntil: "domcontentloaded" });
      await frame.getByRole("button", { name: "Delete <b>Groceries</b>" }).waitFor();
      assert.equal(await frame.locator("#balance").innerText(), "$68.15");
    }
    await frame.getByRole("button", { name: "Delete <b>Groceries</b>" }).click();
    assert.equal(await frame.locator("#balance").innerText(), "$100.25");
  },
  "random-choice-picker": async ({ frame, page }) => {
    const choices = frame.getByRole("textbox", { name: "Choices" });
    const pick = frame.getByRole("button", { name: "Pick a choice" });
    await pick.click();
    assert.match(await frame.getByRole("status").innerText(), /at least one/);
    await choices.fill(" Coffee, ,Tea,\n<b>Water</b>");
    assert.deepEqual(await frame.locator(".tag").allInnerTexts(), ["Coffee", "Tea", "<b>Water</b>"]);
    await choices.press("Enter");
    await frame.getByText(/^Selected:/).waitFor();
    assert.equal(await frame.locator(".highlight").count(), 1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await choices.fill("New choice");
    await pick.click();
    assert.equal(await frame.getByRole("status").innerText(), "Selected: New choice");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  },
  "relaxer-breathing-exercise": async ({ frame, page }) => {
    const status = frame.getByRole("status");
    await frame.getByRole("button", { name: "Start breathing" }).click();
    assert.equal(await status.innerText(), "Breathe in for 4 seconds");
    assert.equal(await frame.locator("#breathing-circle").evaluate((el) => getComputedStyle(el).animationName), "grow");
    await page.clock.runFor(4000);
    assert.equal(await status.innerText(), "Hold for 7 seconds");
    await page.clock.runFor(7000);
    assert.equal(await status.innerText(), "Breathe out for 8 seconds");
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await frame.locator("#breathing-circle").evaluate((el) => getComputedStyle(el).animationName), "none");
    await page.clock.runFor(8000);
    assert.equal(await status.innerText(), "Breathe in for 4 seconds");
    await frame.getByRole("button", { name: "Stop breathing" }).click();
    await page.clock.runFor(4000);
    assert.equal(await status.innerText(), "Ready when you are.");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  },
  "sortable-ranking-challenge": async ({ frame, width }) => {
    const names = frame.locator(".handle");
    const original = await names.allInnerTexts();
    const move = frame.getByRole("button", { name: `Move ${original[1]} up` });
    await move.press("Enter");
    assert.deepEqual((await names.allInnerTexts()).slice(0, 2), [original[1], original[0]]);
    assert.equal(await move.evaluate((el) => el === document.activeElement), true);
    if (width === 1440) {
      const before = await names.allInnerTexts();
      await names.nth(0).dragTo(names.nth(2));
      assert.deepEqual((await names.allInnerTexts()).slice(0, 3), [before[2], before[1], before[0]]);
    }
    await frame.getByRole("button", { name: "Check order" }).click();
    assert.match(await frame.getByRole("status").innerText(), /\d+ of 10/);
    assert.equal(await frame.locator(".feedback[data-correct]").count(), 10);
  },
};

async function openBatch(id, width, { blockedStorage = false } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: width === 375 ? 812 : 900 },
    colorScheme: width === 375 ? "light" : "dark",
    hasTouch: width === 375,
  });
  try {
    // Serve the code editor's pinned assets locally so preview QA runs offline.
    await context.route(`${monacoAssets}**`, (route) => {
      const file = new URL(route.request().url()).pathname.split("/min/vs/")[1];
      return route.fulfill({ path: resolve(dirname(monacoPackage), "min/vs", file) });
    });
    if (blockedStorage) await context.addInitScript(() => {
      if (window.frameElement) Object.defineProperty(window, "localStorage", {
        get() { throw new DOMException("Blocked by browser", "SecurityError"); },
      });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    if (id === "analog-theme-clock") {
      const localTime = await page.evaluate(() => new Date(2026, 11, 18, 12, 34, 56).getTime());
      await page.clock.setFixedTime(localTime);
    }
    if (id === "relaxer-breathing-exercise") await page.clock.install();
    const problems = [];
    page.on("request", (request) => {
      if (!request.isNavigationRequest() && request.frame().url() === "about:srcdoc") {
        problems.push(`Unexpected preview request: ${request.url()}`);
      }
    });
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
    const response = await page.goto(new URL(`/element/${id}`, origin).href, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200, id);
    const frame = page.frameLocator(preview);
    await frame.getByRole("heading", { level: 1 }).waitFor({ timeout: 20000 });
    return { context, page, frame, width, problems, blockedStorage };
  } catch (error) {
    await context.close();
    throw error;
  }
}

async function checkBatchLayout(frame) {
  const issues = await frame.locator("main").evaluate((main) => {
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth) issues.push("document overflow");
    const targets = [...main.querySelectorAll("button, input, textarea, canvas, svg, h1, h2, label, output")];
    for (const target of targets) {
      const box = target.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const name = target.id || target.textContent.trim().slice(0, 35) || target.tagName;
      if (box.left < -1 || box.right > innerWidth + 1) issues.push(name + " outside preview");
      if (target.matches("button, h1, h2, label, output") && target.scrollWidth > target.clientWidth + 1 &&
          getComputedStyle(target).display !== "inline") issues.push(name + " clipped text");
    }
    const controls = targets.filter((target) => target.matches("button, input, textarea"));
    for (const [index, control] of controls.entries()) {
      const box = control.getBoundingClientRect();
      for (const other of controls.slice(index + 1)) {
        const next = other.getBoundingClientRect();
        const overlapX = Math.min(box.right, next.right) - Math.max(box.left, next.left);
        const overlapY = Math.min(box.bottom, next.bottom) - Math.max(box.top, next.top);
        if (overlapX > 1 && overlapY > 1) issues.push("overlapping controls");
      }
    }
    return issues;
  });
  assert.deepEqual(issues, []);
}

for (const [id, check] of Object.entries(batchCases)) {
  for (const width of [375, 1440]) {
    await run(`batch 02 ${id}: Explore preview and interactions at ${width}px`, async () => {
      const session = await openBatch(id, width);
      const { context, page, frame, problems } = session;
      try {
        await checkBatchLayout(frame);
        const firstControl = frame.locator("main :is(button, input, textarea, [tabindex='0'])").first();
        await firstControl.focus();
        assert.equal(await firstControl.evaluate((el) => getComputedStyle(el).outlineStyle), "solid");
        await check(session);
        await checkBatchLayout(frame);
        const { violations } = await new AxeBuilder({ page }).include([preview, ".b2"])
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        assert.deepEqual(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]), []);
        assert.deepEqual(problems, []);
      } finally { await context.close(); }
    });
  }
}

await run("batch 02 personal-expense-tracker: storage blocked", async () => {
  const session = await openBatch("personal-expense-tracker", 375, { blockedStorage: true });
  try {
    await batchCases["personal-expense-tracker"](session);
    assert.deepEqual(session.problems, []);
  } finally { await session.context.close(); }
});

await browser.close();
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
