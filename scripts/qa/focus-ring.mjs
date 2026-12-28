/**
 * Checks that every visible control using shadow-[var(--focus-ring)], on itself
 * or on a wrapper, shows exactly one keyboard focus ring. Other controls are
 * counted but do not fail the check. See scripts/qa/README.md.
 *
 *   QA_ORIGIN=http://localhost:3100 node scripts/qa/focus-ring.mjs
 *   QA_CASE="games" runs matching pages only.
 *   QA_BROWSERS=chromium,firefox,webkit (default: all three; a missing one fails)
 *   QA_PAGES=/games,/tools checks these pages instead.
 *   QA_REPORT=file.json saves what was found for every control.
 */
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import playwright from "playwright";

const origin = process.env.QA_ORIGIN ?? "http://localhost:3100";
const names = (process.env.QA_BROWSERS ?? "chromium,firefox,webkit").split(",");
const pages = (process.env.QA_PAGES?.split(",") ?? [
  "/", "/games", "/games/connect-four", "/games/word-match", "/search?q=pdf", "/resources", "/collections",
  "/technologies/typescript", "/comparisons/frontend-vs-backend-vs-full-stack",
  "/tools/regex-tester", "/tools/html-viewer", "/tools/lorem-ipsum-generator", "/tools/blank-pdf", "/tools/pdf-center", "/tools/click-speed-test",
  "/tools/mouse-scroll-test", "/tools/clip-path-generator", "/tools/animated-background-generator",
]).filter((path) => !process.env.QA_CASE || new RegExp(process.env.QA_CASE).test(path));
assert.ok(pages.length, "QA_CASE matches no page");

// Focuses each control in turn and compares what is drawn before and after.
const audit = () => {
  // Without transitions, computed styles are final as soon as focus moves.
  const still = document.createElement("style");
  still.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
  document.head.append(still);
  const clear = (colour) => /^rgba\(.*, 0\)$|\/ 0\)$|^transparent$/.test(colour);
  // A ring is a shadow with spread but no offset or blur. Drop shadows do not count.
  const ringOf = (shadow) => shadow.split(/,(?![^(]*\))/).map((layer) => layer.trim())
    .filter((layer) => /(^|\s)0px 0px 0px [1-9][\d.]*px/.test(layer) && !clear(layer.replace(/ (inset )?-?[\d.]+px.*$/, ""))).join();
  const marks = (element) => {
    const s = getComputedStyle(element);
    const drawn = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && !clear(s.outlineColor);
    const extra = ["::before", "::after"].map((pseudo) => {
      const p = getComputedStyle(element, pseudo);
      return p.content === "none" ? "" : `${p.opacity} ${p.boxShadow} ${p.borderTopColor} ${p.backgroundColor}`;
    });
    return {
      shadow: ringOf(s.boxShadow),
      outline: drawn ? `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}` : "",
      other: [s.boxShadow, s.borderTopColor, s.borderTopWidth, s.backgroundColor, s.color, s.textDecorationLine, s.opacity, s.transform, ...extra].join(),
    };
  };
  const all = [...document.querySelectorAll("a[href],button,input,select,textarea,summary,iframe,[tabindex],[contenteditable=true]")];
  const controls = all.filter((e) => e.tabIndex >= 0 && !e.disabled && e.tagName !== "IFRAME" && e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 1);
  const report = [];
  for (const control of controls) {
    // The control, the wrappers around it, and siblings styled with "peer".
    const watched = [control];
    for (let e = control.parentElement, i = 0; e && e !== document.body && i < 8; e = e.parentElement, i += 1) watched.push(e);
    watched.push(...(control.parentElement?.children ?? []), ...control.querySelectorAll("*"));
    const unique = [...new Set(watched)].slice(0, 24);
    document.activeElement?.blur?.();
    const before = unique.map(marks);
    control.focus({ preventScroll: true });
    if (document.activeElement !== control) continue;
    const after = unique.map(marks);
    const rings = [];
    const hints = [];
    let usesClass = false;
    unique.forEach((element, i) => {
      const where = element === control ? "self" : element.contains(control) ? "wrapper" : control.contains(element) ? "child" : "sibling";
      const ringClass = /focus[^ ]*:shadow-\[var\(--focus-ring\)\]/.test(element.getAttribute("class") ?? "");
      if (ringClass && (where === "self" || where === "wrapper")) usesClass = true;
      const shadow = after[i].shadow && after[i].shadow !== before[i].shadow;
      const outline = after[i].outline && after[i].outline !== before[i].outline;
      // WebKit draws no shadow on native checkboxes and radio buttons, so they need an outline.
      const native = element.matches("input[type=checkbox],input[type=radio]") && getComputedStyle(element).appearance !== "none";
      if (shadow) rings.push(...(native ? [`${where} shadow`, "not drawn in WebKit"] : [`${where} shadow`]));
      // Tailwind's reset gives Firefox an "auto" outline as well. It only counts
      // as a second ring where the class should have replaced it.
      if (outline && !(shadow && after[i].outline.startsWith("auto") && !ringClass)) rings.push(`${where} outline`);
      if (after[i].other !== before[i].other) hints.push(where);
    });
    report.push({
      keyboard: control.matches(":focus-visible"),
      rings,
      hints,
      usesClass,
      control: `${control.tagName.toLowerCase()}${control.type ? `[${control.type}]` : ""} "${(control.getAttribute("aria-label") || control.textContent || control.id || "").trim().replace(/\s+/g, " ").slice(0, 50)}"`,
      className: control.getAttribute("class") ?? "",
    });
  }
  return report;
};

let failed = 0;
const results = [];
async function runBrowser(name) {
  const browser = await playwright[name].launch();
  const queue = [...pages];
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
      try {
        const page = await context.newPage();
        await page.goto(new URL(path, origin).href, { waitUntil: "load", timeout: 60_000 });
        await page.waitForTimeout(500);
        await page.evaluate(() => document.querySelectorAll("details").forEach((item) => { item.open = true; }));
        // A key press first, so that focus counts as keyboard focus.
        await page.keyboard.press("Tab");
        const report = await page.evaluate(audit);
        const wrong = (item) => item.usesClass && item.rings.length !== 1;
        const using = report.filter((item) => item.usesClass);
        const bad = using.filter(wrong);
        assert.ok(using.length, "No control uses the shared ring class");
        assert.ok(using.every((item) => item.keyboard), "A control was focused without keyboard focus");
        results.push(...report.map((item) => ({ browser: name, path, wrong: wrong(item), ...item })));
        if (bad.length) failed += 1;
        console.log(`${bad.length ? "FAIL" : "PASS"} ${name}: ${path} (${using.length} of ${report.length} controls use the ring, ${bad.length} wrong)`);
        for (const item of bad.slice(0, 5)) console.log(`     ${item.rings.length ? `${item.rings.length} rings (${item.rings})` : "no ring"}: ${item.control}`);
      } catch (error) {
        failed += 1;
        console.log(`FAIL ${name}: ${path}\n     ${String(error).slice(0, 400)}`);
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
if (process.env.QA_REPORT) await writeFile(process.env.QA_REPORT, JSON.stringify(results));
console.log(failed ? `${failed} pages failed` : `All checks passed in ${names.join(", ")}`);
process.exitCode = failed ? 1 : 0;
