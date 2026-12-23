import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

async function main() {
  const origin = process.argv[2] ?? "http://127.0.0.1:3000";
  const browser = await chromium.launch({
    ...(process.env.QA_CHROMIUM ? { executablePath: process.env.QA_CHROMIUM } : {}),
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    for (const mobile of [false, true]) {
      const context = await browser.newContext({
        viewport: mobile ? { width: 375, height: 812 } : { width: 1440, height: 900 },
        isMobile: mobile,
        hasTouch: mobile,
        acceptDownloads: true,
        permissions: ["clipboard-read", "clipboard-write"],
      });
      try {
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        const response = await page.goto(new URL("/tools/text-cleaner", origin).href);
        assert.equal(response?.status(), 200);
        const source = page.getByRole("textbox", { name: "Source text", exact: true });
        const result = page.getByRole("textbox", { name: "Cleaned result", exact: true });
        const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
        const copy = button("Copy");
        const download = button("Download");
        const reuse = button("Use output as input");
        const run = button(/^Run workflow \(/);
        const library = page.getByRole("region", { name: "Actions library" });
        const status = page.locator("#text-cleaner-result-status");
        await source.waitFor();
        assert.equal(await source.evaluate((el) => el === document.activeElement), !mobile);
        assert.equal(await library.getByRole("button", { name: /^Run (?!workflow)/ }).count(), 8);
        assert.equal(await page.locator('[data-tool-column="input"]').getByRole("button", { name: "Sample" }).count(), 1);
        assert.equal(await page.locator('[data-tool-column="output"]').getByRole("button", { name: "Copy" }).count(), 1);
        assert.equal(await copy.isEnabled(), false);
        const sourceBox = await source.boundingBox();
        const resultBox = await result.boundingBox();
        const actionsBox = await library.boundingBox();
        assert.ok(sourceBox && resultBox && actionsBox);
        if (mobile) assert.ok(sourceBox.y < actionsBox.y && actionsBox.y < resultBox.y);
        else {
          assert.ok(sourceBox.x < resultBox.x && actionsBox.y > resultBox.y);
          const positions = await library.getByRole("heading", { level: 3 }).evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().top));
          assert.equal(new Set(positions.map(Math.round)).size, 2);
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

        await button("Sample").click();
        assert.ok((await source.inputValue()).includes("Darma launch notes"));
        assert.ok((await result.inputValue()).includes("This text has extra spaces."));
        assert.ok(await copy.isEnabled());
        await source.fill("  banana \n  apple\nbanana\ncherry  ");
        assert.equal(await status.innerText(), "Output is out of date. Run the action or workflow again.");
        for (const control of [copy, download, reuse, button("Markdown report"), button("Metrics CSV"), button("Production ZIP")]) {
          assert.equal(await control.isEnabled(), false);
        }
        await button("Developer list").click();
        assert.equal(await result.inputValue(), "apple\nbanana\ncherry");
        await button("Move Sort A-Z earlier").click();
        assert.equal(await copy.isEnabled(), false);
        await run.click();
        assert.ok(await copy.isEnabled());
        await button("Run Trim text").click();
        await button("Add Remove extra spaces to workflow").click();
        assert.ok(await copy.isEnabled(), "single-action output is independent of workflow selection");
        await source.fill("  Apple  ");
        await button("Run Trim text").click();
        assert.equal(await result.inputValue(), "Apple");
        if (!mobile) {
          await copy.click();
          assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "Apple");
        }
        const pendingDownload = page.waitForEvent("download");
        await download.click();
        const file = await pendingDownload;
        assert.equal(file.suggestedFilename(), "cleaned-text.txt");
        const path = await file.path();
        assert.ok(path);
        assert.equal(await readFile(path, "utf8"), "Apple");
        await reuse.click();
        assert.equal(await source.inputValue(), "Apple");
        assert.equal(await result.inputValue(), "");

        await source.fill("أَحْمَد إلى آب");
        await button("Arabic cleanup").click();
        assert.equal(await result.inputValue(), "احمد الي اب");
        assert.equal(await result.getAttribute("dir"), "auto");
        await source.fill("Visit https://example.com and hello@example.com");
        await button("Links + emails").click();
        assert.equal(await result.inputValue(), "https://example.com\nhello@example.com");

        await page.getByRole("radio", { name: "Format", exact: true }).click();
        await source.fill("Alpha");
        await page.getByLabel("Prefix text").fill("[");
        await button("Run Add prefix to each line").click();
        assert.equal(await result.inputValue(), "[Alpha");
        await page.getByLabel("Prefix text").fill("!");
        assert.equal(await copy.isEnabled(), false);
        await button("Reset").click();
        assert.equal(await source.inputValue(), "");
        assert.equal(await result.inputValue(), "");
        assert.equal(await copy.isEnabled(), false);
        assert.deepEqual(errors, []);
        console.log(`PASS: ${mobile ? "mobile" : "desktop"}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
