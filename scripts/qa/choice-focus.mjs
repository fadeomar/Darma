/**
 * Checks that native checkboxes and radio buttons show one visible keyboard
 * focus ring. WebKit ignores box-shadow on these controls, so the ring must be
 * a real outline. See scripts/qa/README.md.
 *
 *   QA_ORIGIN=http://localhost:3100 node scripts/qa/choice-focus.mjs
 *   QA_CASE="html-viewer" runs matching pages only.
 *   QA_BROWSERS=chromium,firefox,webkit (default: all three; a missing one fails)
 *   QA_SHOTS=folder saves a picture of the first focused control on each page.
 */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import playwright from "playwright";

const origin = process.env.QA_ORIGIN ?? "http://localhost:3100";
const names = (process.env.QA_BROWSERS ?? "chromium,firefox,webkit").split(",");
const shots = process.env.QA_SHOTS;
if (shots) await mkdir(shots, { recursive: true });

const pages = [
  { path: "/tools/word-counter", type: "checkbox" },
  { path: "/tools/html-viewer", type: "checkbox" },
  { path: "/tools/text-to-speech", type: "checkbox" },
  // Not a tool page, so the tool workspace styles do not apply.
  { path: "/guides/fix-out-of-order-search-results", type: "checkbox" },
  // Here the card around the control draws the ring instead.
  { path: "/tools/blank-pdf", type: "radio", card: true },
  { path: "/tools/bmi-calculator", type: "checkbox", card: true },
];
const cases = pages
  .filter(({ path }) => !process.env.QA_CASE || new RegExp(process.env.QA_CASE).test(path))
  .flatMap((item) => ["light", "dark"].map((theme) => ({ ...item, theme })));
assert.ok(cases.length, "QA_CASE matches no page");

// Reads what the browser actually applies to the focused control.
const readRing = (input) => {
  const probe = document.createElement("i");
  probe.style.color = "var(--color-primary)";
  input.parentElement.append(probe);
  const primary = getComputedStyle(probe).color;
  probe.remove();
  const style = getComputedStyle(input);
  return {
    keyboardFocus: input.matches(":focus-visible"),
    outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineOffset}`,
    primaryColour: style.outlineColor === primary,
    shadow: style.boxShadow,
    outlineHidden: style.outlineStyle === "none" || style.outlineColor === "rgba(0, 0, 0, 0)",
    cardRing: getComputedStyle(input.closest("label") ?? input).boxShadow.includes(primary),
  };
};

let failed = 0;
async function runBrowser(name) {
  const browser = await playwright[name].launch();
  const queue = [...cases];
  await Promise.all(Array.from({ length: 2 }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { path, type, theme, card } = item;
      const label = `${name}: ${path} ${type} ${theme}`;
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
      try {
        await context.addCookies([{ name: "theme", value: theme, url: origin }]);
        const page = await context.newPage();
        await page.goto(new URL(path, origin).href, { waitUntil: "load", timeout: 60_000 });
        await page.evaluate(() => document.querySelectorAll("details").forEach((item) => { item.open = true; }));
        const input = page.locator(`input[type=${type}]:visible:enabled`).first();
        await input.waitFor({ timeout: 10_000 });
        // A key press first, so that focus counts as keyboard focus.
        await page.keyboard.press("Tab");
        await input.focus();
        // WebKit can apply focus styles a few frames late, so wait until they stop changing.
        let ring;
        for (let previous, still = 0; still < 5; previous = JSON.stringify(ring)) {
          await page.waitForTimeout(100);
          ring = await input.evaluate(readRing);
          still = JSON.stringify(ring) === previous ? still + 1 : 0;
        }
        if (shots) {
          const box = await input.boundingBox();
          await page.screenshot({
            path: join(shots, `${name}-${path.split("/").pop()}-${type}-${theme}.png`),
            clip: { x: Math.max(0, box.x - 24), y: Math.max(0, box.y - 24), width: 220, height: box.height + 48 },
          });
        }
        const { keyboardFocus, outline, primaryColour, shadow, outlineHidden, cardRing } = ring;
        assert.ok(keyboardFocus, "The control does not have keyboard focus");
        assert.equal(shadow, "none", "A box-shadow would double the ring");
        if (card) {
          assert.ok(cardRing, "The card shows no focus ring");
          assert.ok(outlineHidden, `The control doubles the card's ring: ${outline}`);
        } else {
          assert.equal(outline, "solid 2px 2px");
          assert.ok(primaryColour, "The outline does not use --color-primary");
          assert.ok(!cardRing, "The card doubles the control's ring");
        }
        console.log(`PASS ${label}`);
      } catch (error) {
        failed += 1;
        console.log(`FAIL ${label}\n     ${String(error).slice(0, 700)}`);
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
