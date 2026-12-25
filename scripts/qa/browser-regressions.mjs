import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const origin = new URL(process.env.QA_ORIGIN ?? "http://127.0.0.1:3100");
assert(["localhost", "127.0.0.1"].includes(origin.hostname), "Use a local test instance.");
const theme = process.env.QA_THEME ?? "light";
assert(["light", "dark"].includes(theme), "QA_THEME must be light or dark");
const phase = process.env.QA_PHASE ?? "after";
const output = resolve(process.env.QA_OUTPUT ?? "/tmp/darma-browser-regressions");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROMIUM });
const results = [];

async function check(id, route, run, viewport = { width: 375, height: 812 }, { verifyHydration = false } = {}) {
  if (process.env.QA_CASE && !new RegExp(process.env.QA_CASE).test(id)) return;
  const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: "reduce" });
  await context.addCookies([{ name: "theme", value: theme, url: origin.href }]);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const hydrationErrors = [];
  if (verifyHydration) {
    const record = (message) => {
      if (/hydration failed|hydration mismatch|SSR has been detected/i.test(message)) hydrationErrors.push(message);
    };
    page.on("pageerror", (error) => record(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") record(message.text());
    });
  }
  const result = { id, route, phase, viewport, theme, browser: browser.version(), at: new Date().toISOString() };
  const screenshot = async (state) => {
    const filename = `${id}__${route.replaceAll("/", "-").slice(1) || "home"}__${viewport.width}x${viewport.height}__${theme}__${state}__${phase}.png`;
    await page.screenshot({ path: resolve(output, filename), animations: "disabled" });
    (result.evidence ??= []).push(filename);
  };
  try {
    const response = await page.goto(new URL(route, origin).href, { timeout: 120000, waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    Object.assign(result, await run(page, screenshot));
    assert.deepEqual(hydrationErrors, []);
    result.status = "PASS";
  } catch (error) {
    result.status = "FAIL";
    result.error = String(error);
  } finally {
    console.log(JSON.stringify(result));
    results.push(result);
    await context.close();
  }
}

function active(page, locator) {
  return locator.evaluate((element) => element === document.activeElement);
}

async function modalChecks(page, { opener, panel, initialFocus, screenshot, open = () => opener.click() }) {
  await open();
  await panel.waitFor({ state: "visible" });
  await screenshot("open");
  const native = await panel.evaluate((node) => node.matches("dialog:modal"));
  const initial = await active(page, initialFocus);
  const focusHistory = [];
  for (const key of ["Shift+Tab", "Tab", "Tab", "Tab", "Tab"]) {
    await page.keyboard.press(key);
    focusHistory.push(await panel.evaluate((node) => node.contains(document.activeElement)));
  }
  await page.keyboard.press("Escape");
  const closed = await panel.isHidden();
  const restored = await active(page, opener);
  await screenshot("escape");
  assert.deepEqual({ native, initial, closed, restored, escapedFocus: focusHistory.includes(false) },
    { native: true, initial: true, closed: true, restored: true, escapedFocus: false });
}

try {
  await check("QA-001", "/", async (page, screenshot) => {
    const opener = page.getByRole("button", { name: "Open Darma command palette" });
    await opener.click();
    const search = page.getByRole("searchbox", { name: "Search Darma" });
    await search.fill("css");
    const close = page.getByRole("button", { name: "Close search", exact: true });
    await close.press("Enter");
    await page.waitForFunction(() => !document.querySelector(".global-search-panel"));
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Open Darma command palette" || location.pathname !== "/", undefined, { timeout: 5000 }).catch(() => {});
    await screenshot("after-enter-on-close");
    assert.equal(new URL(page.url()).pathname, "/");
    assert.equal(await active(page, opener), true);
    await opener.press("Enter");
    await search.fill("contrast checker");
    await screenshot("exact-match-query");
    await search.press("Enter");
    await page.waitForURL("**/tools/contrast-checker");
  }, { width: 1440, height: 900 });

  await check("QA-001-escape", "/", async (page, screenshot) => {
    const opener = page.getByRole("button", { name: "Open Darma command palette" });
    await opener.click();
    const search = page.getByRole("searchbox", { name: "Search Darma" });
    await search.fill("contrast checker");
    await search.press("Escape");
    await screenshot("first-escape");
    assert.equal(await page.getByRole("dialog").isHidden(), true);
    assert.equal(await active(page, opener), true);
  });

  await check("QA-002", "/games/neon-core-defense", async (page, screenshot) => {
    const settings = page.getByRole("button", { name: "Settings", exact: true });
    const panel = page.getByRole("dialog", { name: "Settings", exact: true });
    await settings.press("Enter");
    const opensWithKeyboard = await panel.isVisible();
    if (!opensWithKeyboard) await settings.click();
    await panel.waitFor();
    await screenshot("settings");
    const modal = await panel.evaluate((element) => element.matches("dialog:modal"));
    await page.keyboard.press("Escape");
    await screenshot("escape");
    assert.deepEqual({ opensWithKeyboard, modal, closed: await panel.isHidden(), restored: await active(page, settings) },
      { opensWithKeyboard: true, modal: true, closed: true, restored: true });
  });

  await check("QA-003", "/games/tetris", async (page, screenshot) => {
    await page.locator(".darma-game-experience__player").waitFor();
    const searchTrigger = page.getByRole("button", { name: "Open Darma command palette" });
    await searchTrigger.press("Enter");
    await screenshot("header-enter");
    const search = page.getByRole("searchbox", { name: "Search Darma" });
    assert.equal(await search.isVisible(), true);
    await search.pressSequentially("css grid");
    assert.equal(await search.inputValue(), "css grid");
    await page.keyboard.press("Escape");
    const player = page.locator(".darma-game-experience__player");
    const onboarding = page.getByRole("button", { name: "Enter game" });
    if (await onboarding.isVisible()) await onboarding.click();
    await player.press("Enter");
    await player.getByText("Ready to stack?", { exact: true }).waitFor({ state: "hidden" });
    assert.equal(await player.getByRole("button", { name: "Start game", exact: true }).isHidden(), true);
  }, { width: 1440, height: 900 });

  // The search index loads on demand, so people can press Enter before it arrives.
  for (const [name, act, expected] of [
    ["opens", async () => {}, "/tools/contrast-checker"],
    ["edited", (page) => page.getByRole("searchbox", { name: "Search Darma" }).fill("css grid"), "/tools"],
    ["closed", (page) => page.keyboard.press("Escape"), "/tools"],
    ["failed", async () => {}, "/tools"],
  ]) {
    await check(`SEARCH-EARLY-ENTER-${name}`, "/tools", async (page, screenshot) => {
      let release;
      const held = new Promise((done) => { release = done; });
      await page.route("**/api/search/index", async (route) => {
        await held;
        await (name === "failed" ? route.abort() : route.continue());
      });
      await page.getByRole("button", { name: "Open Darma command palette" }).press("Enter");
      const search = page.getByRole("searchbox", { name: "Search Darma" });
      await search.fill("contrast checker");
      await search.press("Enter");
      await page.getByText("The top result will open when it is ready.").waitFor();
      if (name === "opens") await screenshot("waiting");
      await act(page);
      const settled = page.waitForEvent(name === "failed" ? "requestfailed" : "requestfinished", (request) => request.url().endsWith("/api/search/index"));
      release();
      await settled;
      if (name === "opens") await page.waitForURL(`**${expected}`);
      else await page.waitForTimeout(1000);
      assert.equal(new URL(page.url()).pathname, expected);
      if (name === "failed") await page.getByRole("button", { name: "Try again" }).waitFor();
    }, { width: 1440, height: 900 });
  }

  await check("QA-009", "/tools/spacebar-counter", async (page, screenshot) => {
    const arena = page.getByRole("application", { name: "Spacebar counter arena" });
    const manual = page.getByRole("button", { name: /manual|untimed/i }).first();
    if (await manual.isVisible()) await manual.click();
    await arena.getByRole("button", { name: "Start sprint" }).click();
    const stop = arena.getByRole("button", { name: "Stop" });
    await stop.waitFor();
    await arena.press("Space");
    await stop.press("Space");
    await screenshot("after-space-on-stop");
    await stop.waitFor({ state: "hidden", timeout: 2000 });
  });

  await check("QA-011", "/tools/svg-path-editor", async (page, screenshot) => {
    const opener = page.getByTitle("Keyboard shortcuts");
    const panel = page.locator(".svg-editor-modal");
    await modalChecks(page, { opener, panel, initialFocus: panel.getByRole("button"), screenshot });
    assert.equal(await panel.count(), 0);
  });

  await check("QA-012", "/tools/css-gradient-generator", async (page, screenshot) => {
    const opener = page.getByRole("combobox", { name: "Global Actions" });
    const open = async () => { await opener.focus(); await opener.selectOption({ label: "Import gradient" }); };
    const panel = page.locator(".gs-import-dialog");
    await modalChecks(page, { opener, panel, initialFocus: panel.locator("textarea"), screenshot, open });
    await open();
    const input = panel.getByRole("textbox", { name: "CSS gradient" });
    await input.fill("not a gradient");
    await panel.getByRole("button", { name: "Import gradient" }).click();
    await panel.getByRole("alert").waitFor();
    await input.fill("linear-gradient(to right, #112233, #aabbcc)");
    await panel.getByRole("button", { name: "Import gradient" }).click();
    await panel.waitFor({ state: "hidden" });
  });

  await check("QA-013", "/tools/color-shades", async (page, screenshot) => {
    const title = await page.title();
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href", { timeout: 3000 }).catch(() => null);
    await screenshot("color-shades");
    assert.match(title, /color shades/i);
    assert.equal(new URL(canonical).pathname, "/tools/color-shades");
  });

  await check("QA-017", "/tools/percentage-calculator", async (page, screenshot) => {
    await page.getByRole("button", { name: "What-if table", exact: true }).click();
    const grid = page.getByRole("heading", { name: /^What if/ }).locator("xpath=../following-sibling::div").first();
    await grid.scrollIntoViewIfNeeded();
    await screenshot("scenario-values");
    const result = await grid.evaluate((element) => ({
      overflow: [...element.querySelectorAll(":scope > div > div")].filter((node) => node.classList.contains("font-mono"))
        .map((node) => node.scrollWidth - node.clientWidth),
      columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
    }));
    assert.equal(result.overflow.length, 5);
    assert.ok(result.overflow.every((pixels) => pixels <= 1), JSON.stringify(result));
    assert.ok(result.columns < 5, JSON.stringify(result));
    assert.equal(await page.getByRole("table").getByRole("row").count(), 6);
    return result;
  }, { width: 320, height: 640 });

  for (const width of [320, 1024, 1280]) {
    await check(`QA-020-${width}`, "/tools/app-screenshot-mockup-generator", async (page, screenshot) => {
      const summary = page.locator("summary").filter({ hasText: "Developer handoff & QA", visible: true });
      await summary.click();
      const cards = summary.locator("xpath=..").getByText("Campaign checks before final export", { exact: true })
        .locator("xpath=../../following-sibling::div").first();
      await cards.scrollIntoViewIfNeeded();
      await screenshot("campaign-checks");
      assert.equal(await cards.getByText("Upload a final screenshot before campaign export.").isVisible(), true);
      assert.equal(await cards.locator(":scope > div").count(), 5);
      assert.ok(await cards.locator("p").evaluateAll((nodes) => nodes.every(
        (node) => node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1,
      )));
    }, { width, height: 812 });
  }

  for (const width of [320, 375, 1440]) {
    await check(`QA-021-${width}`, "/games/endless-runner", async (page, screenshot) => {
      const start = page.getByRole("button", { name: "Start run", exact: true });
      await page.locator('button:enabled').and(start).waitFor();
      const enter = page.getByRole("button", { name: "Enter game" });
      if (await enter.isVisible()) await enter.click();
      const stats = page.getByRole("group", { name: "Runner stats" });
      const arena = page.getByRole("img", { name: "Endless Runner game" });
      const checkPlacement = async () => {
        const statsBox = await stats.boundingBox();
        const arenaBox = await arena.boundingBox();
        assert.ok(statsBox && arenaBox && statsBox.y + statsBox.height <= arenaBox.y);
        assert.ok(await stats.locator(":scope > div").evaluateAll((nodes) => nodes.length === 5 && nodes.every(
          (node) => node.scrollWidth <= node.clientWidth + 1,
        )));
      };
      await stats.evaluate((element) => element.scrollIntoView({ block: "center" }));
      await screenshot("runner-hud");
      await checkPlacement();
      await page.getByRole("button", { name: "Open focus mode" }).click();
      await checkPlacement();
      await page.getByRole("button", { name: "Exit focus mode" }).click();
      await start.click();
      await page.getByText("Running", { exact: true }).waitFor();
    }, { width, height: 812 }, { verifyHydration: true });
  }

  for (const [slug, title] of [
    ["animated-geometric-grid-with-color-transitions", "Animated Geometric Grid Background"],
    ["seamless-animated-gradient-text-fill-with-svg", "Animated SVG Gradient Text Fill"],
  ]) {
    await check(`QA-028-${slug}`, `/elements/${slug}`, async (page, screenshot) => {
      const canonicalPath = `/elements/${title.toLowerCase().replaceAll(" ", "-")}`;
      assert.equal(new URL(page.url()).pathname, canonicalPath);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      assert.equal(new URL(canonical).pathname, canonicalPath);
      await page.getByRole("heading", { name: title, exact: true }).waitFor();
      await page.locator(".tiptap").waitFor();
      await screenshot("canonical-element");
    }, undefined, { verifyHydration: true });
  }
  await check("QA-024", "/tools/css-gradient-generator", async (page) => {
    const control = page.getByRole("combobox", { name: "Global Actions" });
    await control.waitFor();
    assert.equal(await control.evaluate((node) => node.closest("button") === null), true);
  });

  for (const [index, route] of [
    "/search", "/collections", "/tools/contrast-checker", "/tools/svg-path-editor",
    "/tools/todo-list/templates", "/articles/learn-grid-css",
  ].entries()) {
    await check(`QA-025-${index + 1}`, route, async (page) => {
      assert.equal(await page.locator("main, [role=main]").count(), 1);
      assert.equal(await page.locator("main#main-content").count(), 1);
    });
  }

  for (const [index, suffix] of [
    "", "/spinners", "/dots", "/skeletons", "/button-loaders", "/progress", "/react", "/tailwind",
  ].entries()) {
    await check(`REG-084-LOADERS-${index + 1}`, `/tools/css-loaders${suffix}`, async (page, screenshot) => {
      const section = page.getByText(/^(Featured loaders|Selected .+)$/).first().locator("xpath=ancestor::section[1]");
      const button = section.getByRole("button").first();
      await button.click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      if (index === 0) await screenshot("featured-loader-details");
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.equal(await active(page, button), true);
    });
  }

} finally {
  await writeFile(resolve(output, `regression-${phase}.json`), JSON.stringify(results, null, 2));
  await browser.close();
}
process.exitCode = results.some((result) => result.status === "FAIL") ? 1 : 0;
