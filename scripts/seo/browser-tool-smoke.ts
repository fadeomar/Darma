import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import { getPublicTools } from "../../src/features/tools/registry";

async function main() {
  const origin = process.argv[2] ?? "http://127.0.0.1:3000";
  const destination = process.argv[3] ?? "/tmp/darma-tools-browser.json";
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROMIUM,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const rows: unknown[] = [];
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
      const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
      // Prevent synthetic analytics events from polluting real reports.
      await context.route(/google-analytics\.com|googletagmanager\.com/, (route) => route.abort());
      const paths = ["/tools", ...getPublicTools().map((tool) => tool.href)];
      const workers = Array.from({ length: 3 }, async (_, worker) => {
        const page = await context.newPage();
        try {
          for (const path of paths.filter((_, index) => index % 3 === worker)) {
            const errors: string[] = [];
            const failedAssets: string[] = [];
            const errorHandler = (error: Error) => errors.push(error.message);
            const responseHandler = (response: import("playwright").Response) => {
              if (response.status() >= 400 && new URL(response.url()).origin === new URL(origin).origin) failedAssets.push(`${response.status()} ${new URL(response.url()).pathname}`);
            };
            page.on("pageerror", errorHandler);
            page.on("response", responseHandler);
            try {
              const response = await page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded", timeout: 45_000 });
              await page.waitForTimeout(350);
              const state = await page.evaluate(() => ({ title: document.title, headings: document.querySelectorAll("h1").length, horizontalOverflow: Math.max(0, document.documentElement.scrollWidth - innerWidth), workspace: !!document.querySelector("[data-tool-workspace],iframe") }));
              let catalog;
              if (path === "/tools") {
                const indexLinks = await page.locator("#all-tool-links a[href]").count();
                const loadMore = page.getByRole("button", { name: /load \d+ more tools/i });
                const hadLoadMore = await loadMore.count();
                let loadMoreClicked = false;
                if (hadLoadMore) {
                  await loadMore.first().click({ timeout: 5_000 });
                  loadMoreClicked = await page.getByText(/Showing 36 of 71 matching tools/).isVisible();
                }
                catalog = { indexLinks, hadLoadMore, loadMoreClicked };
              }
              let miniPaint;
              if (path === "/tools/mini-paint") {
                const iframe = page.frameLocator('iframe[title="miniPaint image editor"]');
                await iframe.locator("#canvas_minipaint").waitFor({ state: "visible", timeout: 15_000 });
                await iframe.locator("#tools_container .item").first().waitFor({ state: "attached" });
                const renderedTools = await iframe.locator("#tools_container .item").count();
                const before = await iframe.locator("#canvas_minipaint").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
                const trigger = page.getByRole("button", { name: "About miniPaint", exact: true });
                await trigger.focus();
                await page.keyboard.press("Enter");
                await page.getByRole("dialog", { name: "About miniPaint" }).waitFor({ state: "visible" });
                const closeFocused = await page.getByRole("button", { name: "Close about miniPaint" }).evaluate((el) => el === document.activeElement);
                await page.keyboard.press("Escape");
                await page.getByRole("dialog", { name: "About miniPaint" }).waitFor({ state: "hidden" });
                const focusReturned = await trigger.evaluate((el) => el === document.activeElement);
                const after = await iframe.locator("#canvas_minipaint").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
                miniPaint = { renderedTools, closeFocused, focusReturned, canvasPreserved: before === after };
              }
              rows.push({ path, viewport, status: response?.status(), ...state, catalog, miniPaint, errors, failedAssets });
            } catch (error) {
              rows.push({ path, viewport, error: String(error), errors, failedAssets });
            } finally {
              page.off("pageerror", errorHandler);
              page.off("response", responseHandler);
            }
          }
        } finally { await page.close(); }
      });
      await Promise.all(workers);
      await context.close();
    }
  } finally {
    await browser.close();
    await writeFile(destination, JSON.stringify(rows, null, 2));
  }
  console.log(`Recorded ${rows.length} desktop/mobile navigation smoke results (functional depth requires tool-specific tests).`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
