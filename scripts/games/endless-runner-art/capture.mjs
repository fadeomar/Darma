// Takes the card and sharing images from the real game.
// Needs a server started with NEXT_PUBLIC_RUNNER_QA=1, and installed Chrome.
//   QA_ORIGIN=http://127.0.0.1:3120 node scripts/games/endless-runner-art/capture.mjs
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:3120";
const out = join(process.cwd(), "public/games/endless-runner");
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 1.5 });
  await page.addInitScript(() => localStorage.setItem("darma:endless-runner:v2", JSON.stringify({ version: 2, best: 0, learned: true })));
  await page.goto(`${origin}/games/endless-runner`, { waitUntil: "domcontentloaded" });
  const play = page.getByRole("button", { name: "Play", exact: true });
  await play.waitFor({ timeout: 40_000 });
  await page.waitForFunction(() => window.__runnerQa);
  await page.evaluate(() => {
    window.__runnerQa.seed(3);
    window.__runnerQa.autopilot(true);
  });
  await play.click();
  // The rising half of the first jump, with the rock and the rest of the coins ahead.
  await page.waitForFunction(() => { const s = window.__runnerQa.inspect(); return s.height > 45 && s.velocity > 150; }, null, { polling: "raf" });
  await page.keyboard.press("p");
  await page.addStyleTag({ content: ".er-overlay{display:none!important}.er-stage{border-radius:0!important}" });
  const shot = await page.locator(".er-canvas").screenshot();
  await sharp(shot).resize(1200, 630, { fit: "cover", position: "left bottom" }).jpeg({ quality: 84, mozjpeg: true }).toFile(join(out, "social.jpg"));
  await sharp(shot).resize(640, 360, { fit: "cover", position: "left" }).webp({ quality: 82 }).toFile(join(out, "cover.webp"));
} finally {
  await browser.close();
}
