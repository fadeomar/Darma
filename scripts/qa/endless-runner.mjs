// Browser checks for Endless Runner. See scripts/qa/README.md.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import * as playwright from "playwright";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:3100";
const url = `${origin}/games/endless-runner`;
const only = process.env.QA_CASE ? new RegExp(process.env.QA_CASE, "i") : null;
const shots = process.env.QA_SHOTS;
const workers = Number(process.env.QA_WORKERS ?? 3);
const engines = (process.env.QA_BROWSERS ?? "chromium").split(",");
const SAVE = "darma:endless-runner:v2";
if (shots) mkdirSync(shots, { recursive: true });

const inspect = (page) => page.evaluate(() => window.__runnerQa.inspect());
// Automated Firefox and WebKit draw without a graphics card, at a few frames a second.
const patience = (page) => (page.context().browser().browserType().name() === "chromium" ? 20_000 : 90_000);
const until = (page, test, timeout = patience(page)) => page.waitForFunction(test, null, { timeout, polling: 50 });
const button = (page, name) => page.locator(".er").getByRole("button", { name, exact: true });
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE);

async function ready(page) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await button(page, "Play").waitFor({ timeout: 45_000 });
  await page.waitForFunction(() => window.__runnerQa);
}
async function play(page, { pilot = false, seed = 3 } = {}) {
  await page.evaluate(([on, value]) => {
    window.__runnerQa.seed(value);
    window.__runnerQa.autopilot(on);
  }, [pilot, seed]);
  await button(page, "Play").click();
  await until(page, () => window.__runnerQa.inspect().phase === "playing");
}
async function finish(page) {
  await page.evaluate(() => {
    window.__runnerQa.autopilot(false);
    window.__runnerQa.end();
  });
  await button(page, "Run again").waitFor({ timeout: patience(page) });
}

const cases = {
  "one press starts, the score adds up and is saved": async ({ page }) => {
    await ready(page);
    assert.equal(await page.getByRole("button", { name: "Enter game" }).count(), 0);
    assert.equal((await inspect(page)).stats.score, 0);
    await play(page, { pilot: true });
    await until(page, () => window.__runnerQa.inspect().stats.coins >= 8);
    await finish(page);
    const { stats } = await inspect(page);
    assert.equal(stats.score, stats.metres + stats.coins * 25 + Math.floor(stats.metres / 250) * 50);
    assert.equal((await saved(page)).best, stats.score);
    await page.locator(".er-title", { hasText: `${stats.score.toLocaleString("en-GB")} points` }).waitFor();
    await button(page, "Run again").click();
    await until(page, () => window.__runnerQa.inspect().stats.activeMs > 100);
    const next = await inspect(page);
    assert.ok(next.stats.score < stats.score && next.lives === 3 && next.stats.coins === 0);
    await page.reload();
    await button(page, "Play").waitFor({ timeout: 45_000 });
    assert.match(await page.locator(".er-stats").innerText(), new RegExp(stats.score.toLocaleString("en-GB")));
  },

  "pausing in mid-jump freezes everything and resumes the same jump": async ({ page }) => {
    await ready(page);
    await play(page);
    await page.keyboard.press("Space");
    await until(page, () => window.__runnerQa.inspect().height > 30);
    await page.keyboard.press("p");
    const before = await inspect(page);
    assert.equal(before.phase, "paused");
    assert.ok(before.height > 0 && before.velocity !== 0);
    await page.waitForTimeout(1200);
    assert.deepEqual(await inspect(page), before);
    await page.keyboard.press("p");
    await until(page, () => window.__runnerQa.inspect().height === 0);
    const after = await inspect(page);
    assert.ok(after.stats.activeMs - before.stats.activeMs < 700, "no catch-up");
  },

  "a shield does not run out while paused": async ({ page }) => {
    await ready(page);
    await play(page);
    await until(page, () => window.__runnerQa.inspect().lives === 2);
    await page.keyboard.press("Escape");
    const { shieldLeftMs } = await inspect(page);
    assert.ok(shieldLeftMs > 500);
    await page.waitForTimeout(1700);
    assert.equal((await inspect(page)).shieldLeftMs, shieldLeftMs);
    assert.equal(await page.locator(".er-lives .sr-only").innerText(), "2 of 3");
  },

  "losing focus pauses, and never resumes by itself": async ({ page }) => {
    await ready(page);
    await play(page);
    await page.keyboard.down("ArrowDown");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    assert.equal((await inspect(page)).phase, "paused");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.waitForTimeout(300);
    assert.equal((await inspect(page)).phase, "paused");
    await page.keyboard.up("ArrowDown");
    await button(page, "Resume").click();
    await until(page, () => window.__runnerQa.inspect().phase === "playing");
    // A key released while paused must not be stuck down.
    await until(page, () => !window.__runnerQa.inspect().sliding);
    assert.ok((await inspect(page)).stats.activeMs < 1500);
  },

  "keyboard: every key works, and keys outside the game are left alone": async ({ page }) => {
    await ready(page);
    await play(page);
    for (const key of ["Space", "ArrowUp", "KeyW"]) {
      await until(page, () => window.__runnerQa.inspect().height === 0 && !window.__runnerQa.inspect().sliding);
      await page.keyboard.press(key);
      await until(page, () => window.__runnerQa.inspect().height > 5);
    }
    for (const key of ["ArrowDown", "KeyS"]) {
      await until(page, () => window.__runnerQa.inspect().height === 0 && !window.__runnerQa.inspect().sliding);
      await page.keyboard.press(key);
      await until(page, () => window.__runnerQa.inspect().sliding);
    }
    await page.keyboard.press("KeyR");
    assert.equal((await inspect(page)).phase, "playing");
    await page.keyboard.press("Escape");
    assert.equal((await inspect(page)).phase, "paused");
    await page.keyboard.press("KeyR");
    await until(page, () => window.__runnerQa.inspect().phase === "playing");
    await page.keyboard.press("p");
    await page.evaluate(() => {
      document.activeElement?.blur();
      window.scrollTo(0, 0);
    });
    await page.keyboard.press("Space");
    await until(page, () => window.scrollY > 100);
    assert.equal((await inspect(page)).phase, "paused");
  },

  "starting from halfway down the page brings the whole game into view": async ({ page }) => {
    await ready(page);
    for (const top of [150, 230, 320]) {
      await page.evaluate((value) => window.scrollTo(0, value), top);
      await page.evaluate(() => document.querySelector(".er-primary").click());
      await until(page, () => window.__runnerQa.inspect().phase === "playing");
      const bar = await page.locator(".er-bar").evaluate((item) => item.getBoundingClientRect().top);
      assert.ok(bar >= 71, `score bar is below the site header from ${top}`);
      await finish(page);
    }
  },

  "keyboard only: play, pause and retry without a mouse": async ({ page }) => {
    await ready(page);
    await button(page, "Play").focus();
    await page.keyboard.press("Enter");
    await until(page, () => window.__runnerQa.inspect().phase === "playing");
    await page.keyboard.press("Space"); // focus must already be in the play area
    await until(page, () => window.__runnerQa.inspect().height > 5);
    await finish(page);
    await page.keyboard.press("Enter");
    await until(page, () => window.__runnerQa.inspect().phase === "playing");
  },

  "touch: hold to slide while jumping, and a cancelled touch lets go": async ({ page }) => {
    await ready(page);
    await play(page);
    const slide = button(page, "Slide");
    const touch = (target, type, id) => target.dispatchEvent(type, { pointerId: id, pointerType: "touch", button: 0, isPrimary: id === 1, bubbles: true });
    await touch(slide, "pointerdown", 1);
    assert.ok((await inspect(page)).sliding);
    await touch(slide, "pointercancel", 1);
    await until(page, () => !window.__runnerQa.inspect().sliding);
    await touch(slide, "pointerdown", 2);
    assert.ok((await inspect(page)).sliding, "works again after a cancel");
    await touch(button(page, "Jump"), "pointerdown", 3);
    await until(page, () => window.__runnerQa.inspect().height > 5);
    await touch(slide, "pointerup", 2);
    await until(page, () => window.__runnerQa.inspect().height === 0);
    assert.equal((await inspect(page)).sliding, false);
    await touch(page.locator(".er-canvas"), "pointerdown", 4);
    await until(page, () => window.__runnerQa.inspect().height > 5);
  },

  "blocked storage does not block the game": async ({ page }) => {
    await page.addInitScript(() => {
      for (const method of ["getItem", "setItem"]) {
        const real = Storage.prototype[method];
        Storage.prototype[method] = function (key, ...rest) {
          if (String(key).includes("endless-runner")) throw new DOMException("denied", "SecurityError");
          return real.call(this, key, ...rest);
        };
      }
    });
    await ready(page);
    await play(page, { pilot: true });
    await until(page, () => window.__runnerQa.inspect().stats.coins > 0);
    await finish(page);
    await page.getByText("This browser is not saving scores").waitFor();
  },

  "the old best score is kept apart": async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("darma:endless-runner:best-score", "4321"));
    await ready(page);
    assert.match(await page.locator(".er-best, .er-stats").first().innerText(), /0/);
    await play(page, { pilot: true });
    await until(page, () => window.__runnerQa.inspect().stats.coins > 0);
    await finish(page);
    await page.locator(".er-text", { hasText: "Your first score" }).waitFor();
    await button(page, "Sound levels and records").click();
    await page.getByText("4,321").waitFor();
    await button(page, "Clear best and last runs").click();
    await button(page, "Yes, clear them").click();
    assert.equal((await saved(page)).best, 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("darma:endless-runner:best-score")), "4321");
  },

  "missing artwork: plain shapes, still playable": async ({ page, allowErrors }) => {
    allowErrors();
    await page.route("**/endless-runner/v2/**", (route) => route.abort());
    await ready(page);
    await page.getByText("Some artwork did not load").waitFor();
    await play(page, { pilot: true });
    await until(page, () => window.__runnerQa.inspect().stats.coins > 3);
    await finish(page);
    await page.unroute("**/endless-runner/v2/**");
    await button(page, "Load it again").click();
    await button(page, "Play").waitFor({ timeout: 45_000 });
    await page.getByText("Some artwork did not load").waitFor({ state: "detached" });
  },

  "missing sound: silent, still playable": async ({ page, allowErrors }) => {
    allowErrors();
    await page.route("**/audio/games/endless-runner/**", (route) => route.abort());
    await ready(page);
    await play(page, { pilot: true });
    await until(page, () => window.__runnerQa.inspect().stats.coins > 0);
  },

  "sound: nothing before a press, suspended when paused, mute is remembered": async ({ page, skip }) => {
    // Playwright's WebKit for Windows has no Web Audio. Check sound on a real Safari.
    if (!(await page.evaluate(() => "AudioContext" in window))) return skip("this browser has no Web Audio");
    await page.addInitScript(() => {
      window.__contexts = [];
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor(...args) {
          super(...args);
          window.__contexts.push(this);
        }
      };
    });
    await ready(page);
    assert.equal(await page.evaluate(() => window.__contexts.length), 0);
    await play(page, { pilot: true });
    await until(page, () => window.__contexts.length === 1 && window.__contexts[0].state === "running");
    await page.keyboard.press("p");
    await until(page, () => window.__contexts[0].state === "suspended");
    await button(page, "Resume").click();
    await until(page, () => window.__contexts[0].state === "running");
    await button(page, "Sound").click();
    assert.equal(await button(page, "Sound").getAttribute("aria-pressed"), "false");
    await page.reload();
    await button(page, "Play").waitFor({ timeout: 45_000 });
    assert.equal(await button(page, "Sound").getAttribute("aria-pressed"), "false");
    assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").filter((entry) => entry.name.includes("ambience")).length), 0);
  },

  "50 retries, 20 pauses and leaving the page leave nothing behind": async ({ page }) => {
    await ready(page);
    await play(page);
    const start = await inspect(page);
    for (let i = 0; i < 50; i += 1) {
      await page.evaluate(() => window.__runnerQa.end());
      await page.keyboard.press("p");
      if (i >= 20) await page.keyboard.press("p");
      await page.keyboard.press("p");
      await page.keyboard.press("KeyR");
    }
    await until(page, () => ["playing", "paused"].includes(window.__runnerQa.inspect().phase));
    const end = await inspect(page);
    assert.equal(end.objects, start.objects);
    assert.equal(end.tweens, 0);
    assert.equal(await page.locator(".er-canvas canvas").count(), 1);
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Games" }).click();
      await page.waitForURL("**/games");
      await page.waitForFunction(() => !window.__runnerQa && !document.querySelector(".er-canvas canvas"));
      await page.goBack();
      await button(page, "Play").waitFor({ timeout: 45_000 });
      assert.equal(await page.locator(".er-canvas canvas").count(), 1);
    }
  },

  "reduced motion and high contrast preferences apply": async ({ page, shot }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    await page.getByRole("button", { name: "Game preferences" }).click();
    await page.getByRole("checkbox", { name: /High contrast/ }).check();
    await play(page, { pilot: true });
    await until(page, () => window.__runnerQa.inspect().stats.coins >= 4);
    assert.ok((await inspect(page)).effects <= 12);
    await shot("high-contrast");
  },
};

for (const [width, height] of [[320, 640], [375, 812], [390, 844], [768, 1024], [1024, 768], [1440, 900], [812, 375]]) {
  cases[`layout ${width}x${height}: everything in view, big enough, no axe problems`] = async ({ page, shot }) => {
    await page.setViewportSize({ width, height });
    await ready(page);
    const check = async (state) => {
      await shot(`${width}-${state}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${state}: no sideways scroll`);
      const small = await page.locator(".er button:visible").evaluateAll((items) => items.filter((item) => { const box = item.getBoundingClientRect(); return box.width < 44 || box.height < 44; }).map((item) => item.textContent || item.ariaLabel));
      assert.deepEqual(small, [], `${state}: targets`);
      const { violations } = await new AxeBuilder({ page }).include(".er").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      assert.deepEqual(violations.map((item) => `${item.id}: ${item.nodes[0].target}`), [], state);
    };
    await check("ready");
    await play(page, { pilot: true });
    await page.waitForTimeout(1500);
    const view = await page.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      const sticky = [...document.querySelectorAll("header")].find((item) => ["sticky", "fixed"].includes(getComputedStyle(item).position));
      return { header: sticky?.getBoundingClientRect().bottom ?? 0, stats: box(".er-stats"), lives: box(".er-lives"), tools: box(".er-tools"), bar: box(".er-bar"), stage: box(".er-stage"), pads: box(".er-pads"), height: window.innerHeight };
    });
    assert.ok(view.bar.top >= view.header - 1, "the site header does not cover the score");
    assert.ok(view.lives.right <= view.tools.left && view.lives.height > 0, "hearts are not covered");
    assert.ok(view.bar.bottom <= view.stage.top + 1, "score does not cover the stage");
    assert.ok(view.stage.bottom <= view.height + 1, "whole stage is on screen");
    assert.ok(view.pads.bottom <= view.height + 1, "buttons are on screen");
    await page.keyboard.press("p");
    await button(page, "Resume").waitFor();
    await check("paused");
    await button(page, "Sound levels and records").click();
    await check("settings");
    await button(page, "Resume").click();
    await finish(page);
    await page.waitForTimeout(700);
    await check("over");
    const card = await page.locator(".er-card").evaluate((item) => item.scrollHeight - item.clientHeight);
    assert.ok(card <= 1, "result is not cut off");
  };
}

const failures = [];
for (const engine of engines) {
  const isChromium = engine === "chromium";
  const browser = await playwright[engine].launch(
    isChromium ? { channel: process.env.QA_CHANNEL ?? "chrome", args: ["--ignore-gpu-blocklist", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding"] } : {},
  );
  const queue = Object.entries(cases).filter(([name]) => !only || only.test(name));
  const total = queue.length;
  let passed = 0;
  let skipped = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, run] = next;
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      const errors = [];
      let tolerant = false;
      let reason = "";
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => message.type() === "error" && /endless|phaser|react|hydrat/i.test(message.text()) && errors.push(message.text()));
      try {
        await run({ page, skip: (why) => (reason = why), allowErrors: () => (tolerant = true), shot: (label) => (shots ? page.screenshot({ path: `${shots}/${engine}-${label}.png` }) : undefined) });
        if (!tolerant) assert.deepEqual(errors, [], "page errors");
        if (reason) skipped += 1;
        else passed += 1;
        console.log(reason ? `  skip ${engine}  ${name} (${reason})` : `  ok   ${engine}  ${name}`);
      } catch (error) {
        failures.push(`${engine}: ${name}`);
        console.log(`  FAIL ${engine}  ${name}\n       ${String(error.message).split("\n").slice(0, 12).join("\n       ")}`);
        if (shots) await page.screenshot({ path: `${shots}/${engine}-FAIL-${name.slice(0, 30).replace(/\W+/g, "-")}.png` }).catch(() => {});
      }
      await context.close();
    }
  }));
  console.log(`${engine}: ${passed}/${total} passed${skipped ? `, ${skipped} skipped` : ""}`);
  await browser.close();
}
process.exitCode = failures.length ? 1 : 0;
