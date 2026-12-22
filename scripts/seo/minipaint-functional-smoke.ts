import { chromium, type Locator, type Page } from "playwright";
import { readFile, writeFile } from "node:fs/promises";

async function main() {
const origin = process.argv[2] ?? "http://127.0.0.1:3000";
const destination = process.argv[3] ?? "/tmp/darma-minipaint-functional.json";
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROMIUM,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const rows: Record<string, unknown>[] = [];

async function readDownload(page: Page, button: Locator) {
  const downloading = page.waitForEvent("download", { timeout: 20_000 });
  await button.click();
  const download = await downloading;
  const pathname = await download.path();
  if (!pathname) throw new Error("Missing downloaded file");
  const bytes = await readFile(pathname);
  return { filename: download.suggestedFilename(), length: bytes.length, header: bytes.subarray(0, 8).toString("hex") };
}

try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    const mobile = viewport.width < 701;
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, acceptDownloads: true });
    await context.route(/google-analytics\.com|googletagmanager\.com/, (route) => route.abort());
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const result: Record<string, unknown> = { viewport, errors };
    const steps: Record<string, unknown> = {};
    const run = async (name: string, operation: () => Promise<unknown>) => {
      try { steps[name] = await operation(); } catch (error) { steps[name] = { error: String(error) }; }
    };
    try {
      await page.goto(new URL("/tools/mini-paint", origin).href, { waitUntil: "domcontentloaded" });
      const frame = page.frameLocator('iframe[title="miniPaint image editor"]');
      const canvas = frame.locator("#canvas_minipaint");
      const screenshot = () => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
      const layerNames = () => frame.locator("#layers_base .layer_name").allTextContents();
      await frame.locator("#tools_container #brush").waitFor({ state: "attached" });
      await canvas.waitFor();
      const activate = async (locator: Locator) => mobile ? locator.tap({ timeout: 6_000 }) : locator.click({ timeout: 6_000 });
      const menu = async (top: string, item: RegExp) => {
        await activate(frame.getByRole("menuitem", { name: top, exact: true }));
        await activate(frame.getByRole("menuitem", { name: item }).first());
      };
      if (mobile) await activate(frame.locator("#left_mobile_menu_button"));
      await activate(frame.locator("#tools_container #brush"));
      if (mobile && await frame.locator("#tools_container").evaluate((el) => el.classList.contains("active"))) {
        await activate(frame.locator("#left_mobile_menu_button"));
      }
      if (!mobile) {
        await run("color", async () => {
          const hex = frame.locator("#color_hex");
          await hex.fill("#E02040");
          await hex.press("Tab");
          return { entered: await hex.inputValue() };
        });
      }
      const draw = async (offset = 0) => {
        const box = await canvas.boundingBox();
        if (!box) throw new Error("No canvas bounding box");
        const x = box.x + Math.min(box.width, viewport.width - box.x) / 4 + offset;
        const y = box.y + Math.min(box.height, viewport.height - box.y) / 3;
        if (mobile) {
          const cdp = await context.newCDPSession(page);
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
          for (let i = 1; i <= 8; i++) {
            await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + i * 3, y: y + i * 3 }] });
          }
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await cdp.detach();
        } else {
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x + 27, y + 21, { steps: 8 });
          await page.mouse.up();
        }
        await page.waitForTimeout(350);
      };
      const blank = await screenshot();
      await draw();
      const drawn = await screenshot();
      steps.draw = { changed: blank !== drawn, layers: await layerNames() };
      await run("about", async () => {
        const help = frame.locator("[data-darma-help-menu]");
        const helpBox = await help.boundingBox();
        const canvasBox = await canvas.boundingBox();
        await activate(help);
        await activate(frame.getByRole("menuitem", { name: /Help & features/ }));
        const dialog = page.getByRole("dialog", { name: "About miniPaint" });
        await dialog.waitFor({ state: "visible", timeout: 5_000 });
        const close = page.getByRole("button", { name: "Close about miniPaint" });
        const closeFocused = await close.evaluate((el) => el === document.activeElement);
        if (mobile) await close.tap(); else await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden", timeout: 5_000 });
        await page.waitForTimeout(120);
        const noOverlap = !!helpBox && !!canvasBox && helpBox.y + helpBox.height <= canvasBox.y;
        return { closeFocused, noOverlap, helpBox, canvasBox, workPreserved: drawn === await screenshot(),
          focusReturned: await help.evaluate((el) => el === document.activeElement) };
      });
      if (!mobile) {
        await run("undoRedo", async () => {
          await menu("Edit", /^Undo/); await page.waitForTimeout(250);
          const undone = await screenshot();
          await menu("Edit", /^Redo/); await page.waitForTimeout(250);
          const redone = await screenshot();
          return { undoChanged: undone !== drawn, redoRestored: redone === drawn };
        });
        await run("layers", async () => {
          const before = await layerNames();
          await frame.locator("#insert_layer").click();
          await page.waitForTimeout(250);
          return { before, after: await layerNames(), added: (await layerNames()).length > before.length };
        });
        await run("quickSaveLoad", async () => {
          await menu("File", /^Quick Save/);
          const storage = await frame.locator("body").evaluate(() => localStorage.getItem("quicksave_data"));
          const before = await screenshot();
          await draw(42);
          const changed = before !== await screenshot();
          await menu("File", /^Quick Load/);
          await page.waitForTimeout(600);
          return { savedBytes: storage?.length ?? 0, changed, restored: before === await screenshot() };
        });
        await run("import", async () => {
          const img = await page.evaluate(() => {
            const c = document.createElement("canvas"); c.width = 32; c.height = 24;
            const ctx = c.getContext("2d")!; ctx.fillStyle = "#00aaff"; ctx.fillRect(0, 0, 32, 24);
            return c.toDataURL().split(",")[1];
          });
          await page.keyboard.press("Escape");
          await activate(frame.locator("#main_menu_0_0"));
          await activate(frame.locator("#main_menu_1_2"));
          await activate(frame.locator("#main_menu_2_0"));
          await frame.locator("#file_open").setInputFiles({ name: "qa-image.png", mimeType: "image/png", buffer: Buffer.from(img, "base64") }, { timeout: 8_000 });
          await page.waitForTimeout(500);
          const names = await layerNames();
          return { names, imported: names.some((name) => name.includes("qa-image")) };
        });
        for (const format of ["PNG", "GIF"]) {
          await run(`export${format}`, async () => {
            await activate(frame.locator("#main_menu_0_0"));
            await activate(frame.locator("#main_menu_1_5"));
            const type = frame.locator('#popup-tr-type label').filter({ hasText: new RegExp(`^${format} -`) });
            await type.click({ timeout: 6_000 });
            const download = await readDownload(page, frame.locator('[data-id="popup_ok"]:visible'));
            return { ...download, correctSignature: format === "PNG" ? download.header === "89504e470d0a1a0a" : download.header.startsWith("47494638") };
          });
        }
      }
      result.steps = steps;
    } catch (error) {
      result.error = String(error);
      result.steps = steps;
    } finally {
      rows.push(result);
      await context.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(destination, JSON.stringify(rows, null, 2));
}
console.log(JSON.stringify(rows, null, 2));
const hasFailure = (value: unknown): boolean => value === false || (Array.isArray(value) ? value.some(hasFailure) : !!value && typeof value === "object" && Object.entries(value).some(([key, child]) => key === "error" || (key === "errors" ? Array.isArray(child) && child.length > 0 : hasFailure(child))));
if (rows.length !== 2 || rows.some(hasFailure)) process.exitCode = 1;

}

main().catch((error) => { console.error(error); process.exitCode = 1; });
