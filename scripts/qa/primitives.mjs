import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";

const fixture = await build({
  stdin: {
    loader: "tsx",
    resolveDir: process.cwd(),
    contents: `
      import React, { useState } from "react";
      import { createRoot } from "react-dom/client";
      import { ModalDialog } from "./src/components/ui/ModalDialog";
      import { ownsGameKey } from "./src/lib/keyboard-ownership";

      function Fixture() {
        const [open, setOpen] = useState("");
        const [activations, setActivations] = useState(0);
        const [presses, setPresses] = useState(0);
        const onKey = (event) => {
          if (!ownsGameKey(event.nativeEvent) || event.repeat || event.code !== "Space") return;
          event.preventDefault();
          setPresses((count) => count + 1);
        };
        return (
          <main>
            <h1>Keyboard and dialog fixture</h1>
            <button onClick={() => setOpen("Short")}>Open short dialog</button>
            <button onClick={() => setOpen("Long")}>Open long dialog</button>
            <button onClick={() => setActivations((count) => count + 1)}>Outside action</button>
            <output aria-label="Action activations">{activations}</output>
            <div data-game-keyboard-arena role="group" aria-label="Game arena" tabIndex={0} onKeyDown={onKey}>
              <button data-arena-key-target>Measurement target</button>
              <button onClick={() => setActivations((count) => count + 1)}>Game settings</button>
              <output aria-label="Measurements">{presses}</output>
            </div>
            {open && <ModalDialog aria-labelledby="fixture-title" initialFocus="textarea" onDismiss={() => setOpen("")}>
              <h2 id="fixture-title">{open} dialog</h2>
              <textarea aria-label="Fixture input" />
              {open === "Long" && Array.from({ length: 18 }, (_, index) => <p key={index}>Dialog content {index + 1}</p>)}
              <button onClick={() => setOpen("")}>Close</button>
            </ModalDialog>}
          </main>
        );
      }

      createRoot(document.getElementById("root")).render(<Fixture />);
    `,
  },
  bundle: true,
  write: false,
  jsx: "automatic",
});
const gradientStudio = await readFile("src/app/tools/css-gradient-generator/CssGradientGeneratorClient.tsx", "utf8");
const studioColor = (name) => {
  const match = gradientStudio.match(new RegExp(`--gs-${name}: (#[0-9a-f]{6});`, "i"));
  assert.ok(match, `Missing light Gradient Studio token ${name}`);
  return match[1];
};
const luminance = (hex) => hex.slice(1).match(/../g).reduce((total, pair, index) => {
  const channel = Number.parseInt(pair, 16) / 255;
  const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  return total + [0.2126, 0.7152, 0.0722][index] * linear;
}, 0);
const studioLabel = luminance(studioColor("text-3"));
for (const name of ["surface-1", "surface-2", "surface-3", "surface-4"]) {
  const surface = luminance(studioColor(name));
  const ratio = (Math.max(studioLabel, surface) + 0.05) / (Math.min(studioLabel, surface) + 0.05);
  assert.ok(ratio >= 4.5, `Gradient Studio text-3 on ${name}: ${ratio.toFixed(2)}:1`);
}
const tokens = await readFile("src/styles/tokens.css", "utf8");
const workspaceStyles = await readFile("src/styles/tool-workspace.css", "utf8");
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Darma primitive fixtures</title>
<style>${tokens}
body { font: 16px system-ui; margin: 1rem; background: var(--color-app-bg); color: var(--color-text-primary); }
button, textarea { font: inherit; }
button { min-height: 44px; padding: .5rem; margin: .25rem; }
dialog { width: min(30rem, calc(100vw - 4rem)); max-height: calc(100dvh - 4rem); overflow: auto; }
textarea { display: block; width: 100%; box-sizing: border-box; }
[role=group] { border: 1px solid; margin-top: 1rem; padding: .5rem; }
:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
</style><div id="root"></div><script src="/fixture.js"></script></html>`;

const server = createServer((request, response) => {
  const javascript = request.url === "/fixture.js";
  response.setHeader("Content-Type", javascript ? "application/javascript" : "text/html");
  response.end(javascript ? fixture.outputFiles[0].contents : html);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const output = resolve(process.env.QA_OUTPUT ?? "/tmp/darma-primitive-qa");
await mkdir(output, { recursive: true });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.QA_CHROMIUM, timeout: 60000 });
  const page = await browser.newPage({ viewport: { width: 320, height: 520 } });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  const inside = page.getByRole("button", { name: "Game settings" });
  const arena = page.getByRole("group", { name: "Game arena" });
  const target = page.getByRole("button", { name: "Measurement target" });
  const presses = page.getByLabel("Measurements");
  await inside.press("Space");
  await page.getByRole("button", { name: "Outside action" }).press("Space");
  assert.equal(await page.getByLabel("Action activations").textContent(), "2");
  assert.equal(await presses.textContent(), "0");
  await arena.press("Space");
  await target.press("Space");
  await target.press("Control+Space");
  assert.equal(await presses.textContent(), "2");

  for (const length of ["Short", "Long"]) {
    const opener = page.getByRole("button", { name: `Open ${length.toLowerCase()} dialog` });
    await opener.press("Enter");
    const dialog = page.getByRole("dialog", { name: `${length} dialog` });
    const input = dialog.getByRole("textbox");
    const close = dialog.getByRole("button", { name: "Close" });
    const isFocused = (locator) => locator.evaluate((element) => element === document.activeElement);
    await dialog.waitFor();
    assert.equal(await dialog.evaluate((element) => element.matches(":modal")), true);
    assert.equal(await isFocused(input), true);
    await input.pressSequentially("css grid");
    assert.equal(await input.inputValue(), "css grid");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await isFocused(close), true);
    await page.keyboard.press("Tab");
    assert.equal(await isFocused(input), true);
    await page.screenshot({ path: resolve(output, `fixture-${length.toLowerCase()}-320x520.png`) });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await isFocused(opener), true);
    assert.equal(await page.evaluate(() => document.body.style.overflow), "");
  }
  await page.setContent(`<!doctype html><html lang="en"><title>Tool workspace fixture</title>
    <style>${tokens}${workspaceStyles}.grid { display: grid; }</style>
    <main><div data-tool-workspace><div class="grid">
      <div data-tool-primary-column>Output</div>
      <aside>Controls</aside>
    </div></div></main></html>`);
  assert.equal(await page.locator("main").count(), 1);
  const controls = page.getByRole("complementary");
  const primaryColumn = page.locator("[data-tool-primary-column]");
  assert.equal(await controls.evaluate((element) => getComputedStyle(element).order), "1");
  assert.equal(await primaryColumn.evaluate((element) => getComputedStyle(element).order), "2");
  await page.setViewportSize({ width: 1280, height: 900 });
  assert.equal(await controls.evaluate((element) => getComputedStyle(element).position), "sticky");

  console.log(`PASS — Gradient Studio light contrast, arena keys, native controls, short/long modal, focus, Escape and tool workspace layout, Chromium ${browser.version()}`);
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
