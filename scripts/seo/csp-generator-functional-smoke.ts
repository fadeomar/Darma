import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";

async function main() {
  const origin = process.argv[2] ?? "http://127.0.0.1:3000";
  const destination = process.argv[3] ?? "/tmp/darma-csp-functional.json";
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROMIUM ?? "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const rows: Record<string, unknown>[] = [];

  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
      const context = await browser.newContext({
        viewport,
        permissions: ["clipboard-read", "clipboard-write"],
        acceptDownloads: true,
      });
      await context.route(/google-analytics\.com|googletagmanager\.com/, (route) => route.abort());
      const page = await context.newPage();
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      const consoleWarnings: string[] = [];
      const failedLocalRequests: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        if (message.text().includes("Each child in a list should have a unique \"key\" prop")) {
          consoleWarnings.push(message.text());
          return;
        }
        consoleErrors.push(message.text());
      });
      page.on("requestfailed", (request) => {
        if (request.url().startsWith(origin)) failedLocalRequests.push(`${request.failure()?.errorText} ${request.url()}`);
      });

      const result: Record<string, unknown> = { viewport, pageErrors, consoleErrors, consoleWarnings, failedLocalRequests };
      try {
        const response = await page.goto(new URL("/tools/csp-generator", origin).href, {
          waitUntil: "domcontentloaded",
          timeout: 45_000,
        });
        await page.getByRole("heading", { name: "CSP Generator", level: 1 }).waitFor();
        result.status = response?.status();
        result.horizontalOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));

        if (viewport.width > 700) {
          await page.getByRole("button", { name: /Strict test/ }).click();
          await page.getByText("Report-only logs violations without blocking").waitFor();
          const output = page.locator(".darma-code-output-pre");
          await output.getByText(/Content-Security-Policy-Report-Only/).waitFor();
          await output.getByText(/report-uri \/csp-report/).waitFor();

          await page.getByRole("switch", { name: /Report-only on/ }).click();
          await output.getByText(/Content-Security-Policy:/).waitFor();

          const customSource = page.getByLabel("Custom domain or source");
          await customSource.fill("'made-up-keyword'");
          await page.getByRole("button", { name: "Add", exact: true }).click();
          await page.getByRole("alert").filter({ hasText: /supported CSP keyword/ }).waitFor();

          await customSource.fill("https://api.example.com");
          await page.getByRole("button", { name: "Add", exact: true }).click();
          await page.getByText("https://api.example.com", { exact: true }).waitFor();

          await page.getByRole("button", { name: /Advanced directives/ }).click();
          const defaultSource = page.getByLabel("Add source to default-src");
          await defaultSource.fill("'none'");
          const defaultForm = defaultSource.locator("xpath=..");
          await defaultForm.getByRole("button", { name: "Add", exact: true }).click();
          await defaultForm.locator("xpath=..").getByRole("alert").filter({ hasText: /must be the only source/ }).waitFor();

          await page.getByRole("button", { name: "Copy", exact: true }).click();
          const copied = await page.evaluate(() => navigator.clipboard.readText());
          const downloading = page.waitForEvent("download");
          await page.getByRole("button", { name: "Download", exact: true }).click();
          const download = await downloading;
          result.functional = {
            reportOnly: true,
            enforcingHeader: true,
            invalidKeywordBlocked: true,
            noneConflictBlocked: true,
            customSourceAdded: copied.includes("https://api.example.com"),
            copiedHeader: copied.startsWith("Content-Security-Policy:"),
            downloadName: download.suggestedFilename(),
          };
        }
      } catch (error) {
        result.error = String(error);
      } finally {
        rows.push(result);
        await context.close();
      }
    }
  } finally {
    await browser.close();
    await writeFile(destination, JSON.stringify(rows, null, 2));
  }

  const failed = rows.some((row) =>
    row.error ||
    row.status !== 200 ||
    row.horizontalOverflow !== 0 ||
    (row.pageErrors as string[]).length ||
    (row.consoleErrors as string[]).length ||
    (row.failedLocalRequests as string[]).length ||
    (row.functional && Object.entries(row.functional as Record<string, unknown>).some(([key, value]) => key !== "downloadName" && value !== true))
  );
  console.log(JSON.stringify(rows, null, 2));
  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
