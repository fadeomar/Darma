/** Checks the Image Compressor & Resizer in real browsers:
 * QA_ORIGIN=http://127.0.0.1:3100 npm run qa:image-compressor
 * QA_BROWSERS picks engines (default "chromium"; e.g. "chromium,firefox,webkit").
 * QA_CASE filters cases by name. QA_OUTPUT saves screenshots to an existing folder.
 * Every picture is generated here. No real photos or personal data are used.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import JSZip from "jszip";
import * as playwright from "playwright";
import sharp from "sharp";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:3100";
const engines = (process.env.QA_BROWSERS ?? "chromium").split(",");
const only = process.env.QA_CASE ? new RegExp(process.env.QA_CASE) : null;
const output = process.env.QA_OUTPUT;
const URL_PATH = "/tools/image-compressor-resizer";
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

/** Left half red, right half blue, with grain so that it compresses like a photo. */
function scene(width, height, grain = 24) {
  const pixels = Buffer.alloc(width * height * 3);
  let seed = 7;
  for (let index = 0; index < width * height; index++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const noise = grain ? (seed >> 16) % grain : 0;
    const left = index % width < width / 2;
    pixels[index * 3] = (left ? 200 : 20) + noise;
    pixels[index * 3 + 1] = 20 + noise + Math.round((60 * Math.floor(index / width)) / height);
    pixels[index * 3 + 2] = (left ? 20 : 200) + noise;
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } });
}
const file = (name, buffer, mimeType = "image/jpeg") => ({ name, mimeType, buffer });
const jpeg = await scene(1600, 1200).jpeg({ quality: 95 }).toBuffer();
const portrait = await scene(1200, 1600).jpeg({ quality: 95 }).toBuffer();
const small = await scene(300, 200).jpeg({ quality: 90 }).toBuffer();
const tired = await scene(800, 600).jpeg({ quality: 25 }).toBuffer();
const png = await scene(800, 600).png().toBuffer();
const webp = await scene(1000, 800).webp({ quality: 95 }).toBuffer();
const logo = await sharp({ create: { width: 200, height: 100, channels: 4, background: CLEAR } })
  .composite([{ input: await sharp({ create: { width: 100, height: 100, channels: 3, background: "#ff0000" } }).png().toBuffer(), left: 0, top: 0 }]).png().toBuffer();
const located = await scene(400, 200).jpeg({ quality: 95 })
  .withExif({ IFD0: { Artist: "Example Person" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "31/1 30/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "34/1 15/1 0/1" } })
  .withMetadata({ orientation: 6 }).toBuffer();
const animated = await sharp(Buffer.concat([Buffer.alloc(40 * 40 * 3, 200), Buffer.alloc(40 * 40 * 3, 20)]), { raw: { width: 40, height: 80, channels: 3, pageHeight: 40 } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();

const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const picker = (page) => page.locator("main input[type=file]").first();
const status = (page) => page.locator("main p[role=status]");
const settingsPanel = (page) => page.getByRole("region", { name: "Settings" });
const runButton = (page) => settingsPanel(page).getByRole("button", { name: /^(Make|Get|Resize|Convert|Working)/ });

async function add(page, files, expected = Array.isArray(files) ? files.length : 1) {
  await picker(page).setInputFiles(files);
  await status(page).filter({ hasText: `${expected} image${expected === 1 ? "" : "s"} added` }).waitFor({ state: "attached" });
}
const goal = (page, label) => page.getByLabel("What do you want to do?").selectOption({ label });
async function run(page) {
  await runButton(page).click();
  await status(page).filter({ hasText: "Finished." }).waitFor({ state: "attached" });
}
async function save(page, locator) {
  const [item] = await Promise.all([page.waitForEvent("download"), locator.click()]);
  return { name: item.suggestedFilename(), data: await readFile(await item.path()) };
}
const saveOne = (page) => save(page, button(page, "Download"));
async function unzip(data) {
  const zip = await JSZip.loadAsync(data);
  return Object.fromEntries(await Promise.all(Object.values(zip.files).map(async (entry) => [entry.name, await entry.async("nodebuffer")])));
}
const facts = async (data) => { const { width, height, format, exif, hasAlpha } = await sharp(data).metadata(); return { width, height, format, exif: Boolean(exif), hasAlpha }; };
const pixel = async (data, left, top) => [...await sharp(data).ensureAlpha().extract({ left, top, width: 1, height: 1 }).raw().toBuffer()];
const isRed = ([r, , b]) => r > 150 && b < 110;
const isBlue = ([r, , b]) => b > 150 && r < 110;

async function checkPage(page, label) {
  const wide = await page.evaluate(() => {
    const limit = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= limit) return [];
    return [...document.querySelectorAll("#tool-workspace *")].filter((node) => node.getBoundingClientRect().right > limit + 1).slice(0, 3).map((node) => node.outerHTML.slice(0, 160));
  });
  assert.deepEqual(wide, [], `${label}: content is wider than the screen`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${label}: page scrolls sideways`);
}
async function checkAxe(page, label) {
  const { violations } = await new AxeBuilder({ page }).include("#tool-workspace").withTags(AXE_TAGS).analyze();
  assert.deepEqual(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 200)} ${nodes[0].failureSummary}`), [], label);
}

const cases = {
  "compress JPG, PNG and WebP": async (page) => {
    await add(page, file("Holiday Photo.JPG", jpeg));
    await run(page);
    await page.waitForFunction(() => document.activeElement?.id === "image-workspace");
    let saved = await saveOne(page);
    assert.equal(saved.name, "Holiday Photo-compressed.jpg");
    assert.deepEqual(await facts(saved.data), { width: 1600, height: 1200, format: "jpeg", exif: false, hasAlpha: false });
    assert.ok(saved.data.length < jpeg.length / 2);

    await button(page, "Start again").click();
    await add(page, file("shot.png", png, "image/png"));
    await run(page);
    await page.getByText("Saved as WebP instead of PNG").waitFor();
    saved = await saveOne(page);
    assert.equal(saved.name, "shot-compressed.webp");
    assert.equal((await facts(saved.data)).format, "webp");
    assert.ok(saved.data.length < png.length);

    await button(page, "Start again").click();
    await add(page, file("web.webp", webp, "image/webp"));
    await run(page);
    saved = await saveOne(page);
    assert.equal((await facts(saved.data)).format, "webp");
    assert.ok(saved.data.length < webp.length);
  },

  "resize without distortion": async (page) => {
    await add(page, file("a.jpg", jpeg));
    await goal(page, "Resize for a platform");
    const size = page.getByLabel("New size");
    const check = async (expected) => { await run(page); const { width, height } = await facts((await saveOne(page)).data); assert.deepEqual([width, height], expected); };
    await size.selectOption("width"); await page.getByLabel("Width (px)").fill("800"); await check([800, 600]);
    await size.selectOption("height"); await page.getByLabel("Height (px)").fill("300"); await check([400, 300]);
    await size.selectOption("percent"); await page.getByLabel("Percentage of the original (%)").fill("25"); await check([400, 300]);
    await size.selectOption("box"); await page.getByLabel("Width (px)").fill("500"); await page.getByLabel("Height (px)").fill("500"); await check([500, 375]);
    // Larger than the picture: not enlarged unless asked.
    await size.selectOption("width"); await page.getByLabel("Width (px)").fill("2000"); await check([1600, 1200]);
    await page.getByLabel("Do not enlarge small images").uncheck(); await check([2000, 1500]);
  },

  "presets crop instead of stretching": async (page) => {
    await add(page, file("tall.jpg", portrait));
    await goal(page, "Resize for a platform");
    await page.getByRole("radio", { name: "YouTube thumbnail" }).check();
    await run(page);
    await page.getByText("The edges were cut off to fit the shape").waitFor();
    let { data, name } = await saveOne(page);
    assert.equal(name, "tall-resized.jpg");
    let { width, height } = await facts(data);
    assert.deepEqual([width, height], [1200, 675]);
    await page.getByRole("radio", { name: "Profile picture" }).check();
    await page.getByLabel("Part to keep").selectOption("top");
    await run(page);
    ({ data } = await saveOne(page));
    ({ width, height } = await facts(data));
    assert.deepEqual([width, height], [512, 512]);
    assert.ok(isRed(await pixel(data, 100, 200)) && isBlue(await pixel(data, 400, 200)), "both halves are kept");
  },

  "size limits are met or explained": async (page) => {
    await page.getByRole("radio", { name: "Fit an upload size limit" }).check();
    await add(page, file("a.jpg", jpeg));
    await button(page, "200 KB").click();
    await run(page);
    await page.getByText("Under your limit of 200 KB").waitFor();
    let { data } = await saveOne(page);
    assert.ok(data.length <= 200_000 && data.length > 120_000, `used ${data.length} of 200000`);
    // Too small for quality alone, so pixels are removed and the page says so.
    await page.getByLabel("Or type a limit (KB)").fill("20");
    await run(page);
    await page.getByText(/Width and height were reduced to/).waitFor();
    ({ data } = await saveOne(page));
    assert.ok(data.length <= 20_000);
    const { width, height } = await facts(data);
    assert.ok(Math.abs(width / height - 4 / 3) < 0.02);
    // Not allowed to remove pixels: an honest failure with a way forward.
    await page.getByLabel("Reduce the width and height if needed").uncheck();
    await run(page);
    await page.getByText(/We could not get this under 19.5 KB/).waitFor();
    assert.equal(await page.getByText("Under your limit").count(), 0);
    await button(page, "Reduce width and height").click();
    await page.getByText("Under your limit of 20 KB").waitFor();
    // A missing value is explained next to the field, which gets the focus.
    await page.getByLabel("Or type a limit (KB)").fill("");
    await runButton(page).click();
    await page.getByText("Enter a size from 5 to 50,000 KB.").waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute("data-field") === "limitKB");
    assert.ok(await page.evaluate(() => document.activeElement.getAttribute("aria-describedby").split(" ").some((id) => document.getElementById(id)?.textContent.includes("Enter a size"))));
  },

  "formats and transparency": async (page) => {
    await add(page, file("logo.png", logo, "image/png"));
    await goal(page, "Convert image format");
    await run(page);
    let saved = await saveOne(page);
    assert.equal(saved.name, "logo-webp.webp");
    assert.equal((await pixel(saved.data, 150, 50))[3], 0, "WebP keeps see-through areas");
    await page.getByRole("radio", { name: "JPG" }).check();
    await page.getByText("JPG cannot keep see-through areas").waitFor();
    await run(page);
    saved = await saveOne(page);
    assert.equal(saved.name, "logo-jpg.jpg");
    assert.ok((await pixel(saved.data, 150, 50)).slice(0, 3).every((value) => value > 245), "white background");
    await page.getByLabel("Background colour").fill("#0000ff");
    await run(page);
    assert.ok(isBlue(await pixel((await saveOne(page)).data, 150, 50)), "chosen background");
    await page.getByRole("radio", { name: "PNG" }).check();
    await run(page);
    saved = await saveOne(page);
    assert.equal((await facts(saved.data)).format, "png");
    assert.equal((await pixel(saved.data, 150, 50))[3], 0);
  },

  "hidden details and rotation": async (page) => {
    assert.equal((await facts(located)).exif, true);
    await add(page, file("where.jpg", located));
    await page.getByText("200 × 400 px", { exact: false }).first().waitFor();
    for (const format of ["image/jpeg", "image/webp", "image/png"]) {
      await goal(page, "Convert image format");
      await page.locator(`input[name=image-format][value="${format}"]`).check();
      await run(page);
      const { data } = await saveOne(page);
      const { exif, width, height } = await facts(data);
      assert.deepEqual([exif, width, height], [false, 200, 400], format);
      assert.ok(!data.includes("Example Person") && !data.includes("GPS"));
      assert.ok(isRed(await pixel(data, 100, 50)) && isBlue(await pixel(data, 100, 350)), "stays upright");
    }
  },

  "files that cannot be used": async (page) => {
    await add(page, [
      file("good.jpg", small), file("broken.jpg", Buffer.concat([jpeg.subarray(0, 20), Buffer.alloc(50)])), file("empty.png", Buffer.alloc(0), "image/png"),
      file("phone.heic", Buffer.from("\0\0\0\x18ftypheic00000000", "latin1"), "image/heic"), file("notes.jpg", Buffer.from("just text")),
      file("moving.webp", animated, "image/webp"),
    ], 2);
    const alert = page.locator("main").getByRole("alert");
    const text = await alert.innerText();
    for (const part of ["broken.jpg: This picture is damaged", "empty.png: This file is empty", "phone.heic: This is a HEIC photo", "notes.jpg: This file type is not supported"]) assert.ok(text.includes(part), `${part} in ${text}`);
    assert.equal(await page.locator("li[data-status]").count(), 2, "good files are kept");
    await run(page);
    await button(page, "Compare moving.webp").click();
    await page.getByText("only has the first frame").waitFor();
    await button(page, "Close this message").click();
    assert.equal(await alert.count(), 0);
    await button(page, "Clear all").click();
    // Too heavy and too many pixels.
    await picker(page).setInputFiles([file("huge.png", await sharp({ create: { width: 9000, height: 8000, channels: 3, background: "#ff0000" } }).png().toBuffer(), "image/png")]);
    await alert.filter({ hasText: "64 megapixels" }).waitFor();
  },

  "files that are too heavy": async (page) => {
    await page.evaluate(() => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(50 * 1024 * 1024 + 1)], "heavy.jpg", { type: "image/jpeg" }));
      const input = document.querySelector("main input[type=file]");
      input.files = data.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.locator("main").getByRole("alert").filter({ hasText: "over 50 MB" }).waitFor();
  },

  "bigger results are reported": async (page) => {
    await add(page, file("tired.jpg", tired));
    await settingsPanel(page).getByRole("radio", { name: "Best quality" }).check();
    await run(page);
    await page.getByText(/^\d+% bigger$/i).first().waitFor();
    await page.getByText("You can keep using the original").waitFor();
    await button(page, "Try the smallest size").click();
    await status(page).filter({ hasText: "Finished." }).waitFor({ state: "attached" });
    assert.ok(await settingsPanel(page).getByRole("radio", { name: "Smallest size" }).isChecked());
  },

  "batch, ZIP and names": async (page) => {
    await page.getByRole("radio", { name: "Optimize multiple images" }).check();
    const arabic = "صورة العائلة.jpg";
    await add(page, [file("same.jpg", small), file("SAME.jpg", small), file(arabic, small), file("logo.png", logo, "image/png")]);
    await run(page);
    let { name, data } = await save(page, button(page, "Download all as ZIP"));
    assert.match(name, /^darma-images-\d{4}-\d\d-\d\d\.zip$/);
    const files = await unzip(data);
    assert.deepEqual(Object.keys(files).sort(), ["SAME-compressed-2.jpg", "logo-compressed.webp", "same-compressed.jpg", "صورة العائلة-compressed.jpg"].sort());
    for (const entry of Object.values(files)) assert.ok((await facts(entry)).width > 0);
    await page.getByLabel("Select same.jpg", { exact: true }).uncheck();
    await page.getByLabel("Select logo.png").uncheck();
    ({ data } = await save(page, button(page, "Download selected (2)")));
    assert.deepEqual(Object.keys(await unzip(data)).length, 2);
    assert.equal((await save(page, button(page, `Download ${arabic}`))).name.normalize("NFC"), "صورة العائلة-compressed.jpg");
    // Only new pictures are processed after adding more.
    await add(page, file("extra.jpg", small));
    await button(page, "Make image smaller").waitFor();
    await button(page, "Remove extra.jpg").click();
    // Changing a setting marks the old results.
    await settingsPanel(page).getByRole("radio", { name: "Smallest size" }).check();
    assert.equal(await page.getByText("Done, with earlier settings").count(), 4);
    // More than the limit: twenty are kept and the rest are named.
    await add(page, Array.from({ length: 18 }, (_, index) => file(`n${index}.jpg`, small)), 16);
    assert.equal(await page.locator("li[data-status]").count(), 20);
    await page.locator("main").getByRole("alert").filter({ hasText: "n17.jpg: Not added" }).waitFor();
  },

  "one failure does not stop a batch": async (page) => {
    await add(page, [file("one.jpg", small), file("two.jpg", small), file("three.jpg", small)]);
    // Makes the browser fail while saving the second picture only.
    await page.evaluate(() => {
      const real = HTMLCanvasElement.prototype.toBlob;
      let calls = 0;
      HTMLCanvasElement.prototype.toBlob = function (callback, ...rest) { return ++calls === 2 ? callback(null) : real.call(this, callback, ...rest); };
    });
    await run(page);
    assert.deepEqual(await page.locator("li[data-status]").evaluateAll((nodes) => nodes.map((node) => node.dataset.status)), ["done", "failed", "done"]);
    await page.locator("li[data-status=failed]").getByText("ran out of memory").waitFor();
    assert.match(await status(page).innerText(), /2 images ready to download.*1 image did not work/);
    // Trying again only repeats the one that failed.
    await button(page, "Make image smaller").click();
    await page.waitForFunction(() => document.querySelectorAll("li[data-status=done]").length === 3);
  },

  "cancel and double clicks": async (page) => {
    await add(page, Array.from({ length: 6 }, (_, index) => file(`p${index}.jpg`, jpeg)));
    await page.evaluate(() => {
      const real = HTMLCanvasElement.prototype.toBlob;
      window.saves = 0;
      HTMLCanvasElement.prototype.toBlob = function (callback, ...rest) { window.saves++; setTimeout(() => real.call(this, callback, ...rest), 250); };
    });
    await runButton(page).dblclick();
    await page.waitForFunction(() => document.querySelectorAll("li[data-status=done]").length >= 1);
    await button(page, "Cancel").click();
    await status(page).filter({ hasText: "Stopped." }).waitFor({ state: "attached" });
    const states = await page.locator("li[data-status]").evaluateAll((nodes) => nodes.map((node) => node.dataset.status));
    assert.ok(states.includes("done") && states.includes("ready") && !states.includes("processing"), states.join());
    await run(page);
    assert.equal(await page.locator("li[data-status=done]").count(), 6);
    assert.ok(await page.evaluate(() => window.saves) <= 7, "no picture is processed twice");
  },

  "paste and drop": async (page) => {
    const send = (type, name) => page.evaluate(([kind, fileName, bytes]) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], fileName, { type: "image/jpeg" }));
      if (kind === "paste") {
        const event = new Event("paste", { bubbles: true, cancelable: true });
        Object.defineProperty(event, "clipboardData", { value: data });
        document.body.dispatchEvent(event);
        return event.defaultPrevented;
      }
      const make = (name) => { const event = new Event(name, { bubbles: true, cancelable: true }); Object.defineProperty(event, "dataTransfer", { value: data }); return event; };
      document.querySelector("h1").dispatchEvent(make("dragover"));
      const drop = make("drop");
      document.querySelector("h1").dispatchEvent(drop);
      return drop.defaultPrevented;
    }, [type, name, [...small]]);
    assert.equal(await send("paste", "image.png"), true);
    await status(page).filter({ hasText: "1 image added" }).waitFor({ state: "attached" });
    // Dropping beside the box must not open the file and lose the work.
    assert.equal(await send("drop", "dropped.jpg"), true);
    await page.getByRole("heading", { name: "Your images (2)" }).waitFor();
  },

  "keyboard only": async (page, { engine }) => {
    await page.locator('input[name=image-goal][value="smaller"]').focus();
    await page.keyboard.press("ArrowDown");
    assert.ok(await page.getByRole("radio", { name: "Fit an upload size limit" }).isChecked());
    // Safari only reaches some controls with Tab when a system setting is on.
    if (engine !== "webkit") {
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.type), "file");
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.keyboard.press("Enter")]);
      await chooser.setFiles(file("a.jpg", jpeg));
    } else await picker(page).setInputFiles(file("a.jpg", jpeg));
    await page.waitForFunction(() => document.activeElement?.id === "image-workspace");
    await runButton(page).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.id === "image-workspace");
    const slider = page.getByRole("slider", { name: "Compare before and after: a.jpg" });
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await slider.getAttribute("aria-valuetext"), "51% before, 49% after");
    await page.keyboard.press("Home");
    assert.equal(await slider.inputValue(), "0");
    await button(page, "Start again").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.type === "file");
  },

  "slider follows the pointer": async (page) => {
    await add(page, file("a.jpg", jpeg));
    await run(page);
    const box = await page.locator("[data-compare]").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    const value = Number(await page.locator("[data-compare] input").inputValue());
    assert.ok(Math.abs(value - 20) <= 3, `slider at ${value}`);
    await button(page, "Show side by side").click();
    assert.equal(await page.locator("main figure img").count(), 2);
  },

  "nothing leaves the browser": async (page) => {
    const sent = [];
    page.on("request", (request) => { if (!/^(blob|data):/.test(request.url())) sent.push({ url: request.url(), method: request.method(), body: request.postData() ?? "" }); });
    await add(page, [file("secret-name.jpg", jpeg), file("other-name.jpg", small)]);
    await run(page);
    await save(page, button(page, "Download all as ZIP"));
    const outside = sent.filter(({ url, method, body }) => method !== "GET" || !url.startsWith(origin) || /secret-name|other-name/.test(url + body));
    assert.deepEqual(outside, []);
  },

  "temporary links are released": async (page) => {
    await page.addInitScript(() => {
      window.live = new Set();
      const { createObjectURL, revokeObjectURL } = URL;
      URL.createObjectURL = (blob) => { const url = createObjectURL.call(URL, blob); window.live.add(url); return url; };
      URL.revokeObjectURL = (url) => { window.live.delete(url); revokeObjectURL.call(URL, url); };
    });
    await page.reload();
    for (let round = 0; round < 3; round++) {
      await add(page, [file("a.jpg", small), file("b.jpg", small)]);
      await run(page);
      await settingsPanel(page).getByRole("radio", { name: "Best quality" }).check();
      await run(page);
      // Original, thumbnail and result for each picture.
      assert.equal(await page.evaluate(() => window.live.size), 6);
      await button(page, "Clear all").click();
      assert.equal(await page.evaluate(() => window.live.size), 0);
    }
  },

  "a phone photo stays responsive": async (page) => {
    const phone = await sharp(await scene(1008, 756).png().toBuffer()).resize(4032, 3024).jpeg({ quality: 92 }).toBuffer();
    await page.evaluate(() => {
      window.longest = 0;
      let last = performance.now();
      const beat = () => { const now = performance.now(); window.longest = Math.max(window.longest, now - last); last = now; setTimeout(beat, 0); };
      beat();
    });
    await page.getByRole("radio", { name: "Fit an upload size limit" }).check();
    await add(page, file("phone.jpg", phone));
    const started = Date.now();
    await run(page);
    const took = Date.now() - started;
    const longest = Math.round(await page.evaluate(() => window.longest));
    console.log(`    12 megapixels under 500 KB: ${took} ms, longest pause ${longest} ms`);
    await page.getByText("Under your limit of 500 KB").waitFor();
    assert.ok(longest < 1500, `page paused for ${longest} ms`);
  },

  "layout and accessibility at every size": async (page, { engine }) => {
    const long = `${"very-long-file-name-".repeat(6)}.jpg`;
    const sizes = [[320, 640], [375, 812], [390, 844], [844, 390], [768, 1024], [1024, 768], [1280, 800], [1440, 900]];
    const shot = (name) => (output ? page.screenshot({ path: path.join(output, `${engine}-${name}.png`), fullPage: true }) : null);
    const sweep = async (label) => {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await checkPage(page, `${label} at ${width}`);
        if ([320, 844, 1024].includes(width)) await shot(`${label}-${width}`);
      }
      for (const mode of ["light", "dark"]) {
        await page.evaluate((value) => { document.documentElement.dataset.mode = value; }, mode);
        await page.addStyleTag({ content: "*{transition:none !important}" });
        await checkAxe(page, `${label}, ${mode}`);
      }
      await page.setViewportSize({ width: 320, height: 640 });
      const tiny = await page.locator("#tool-workspace :is(button, label:has(input), summary, select, input:not([type=checkbox], [type=radio], [type=file]))").evaluateAll((nodes) =>
        nodes.map((node) => ({ box: node.getBoundingClientRect(), html: node.outerHTML.slice(0, 120) })).filter(({ box }) => box.width && (box.height < 24 || box.width < 24)).map(({ html }) => html));
      assert.deepEqual(tiny, [], `${label}: touch targets`);
    };
    await sweep("start");
    await add(page, file(long, jpeg));
    await goal(page, "Resize for a platform");
    await page.getByText("Advanced settings").click();
    await page.getByText(/^More sizes/).click();
    await sweep("settings");
    await page.getByLabel("Width (px)").fill("900");
    await run(page);
    await sweep("result");
    await add(page, [file("صورة طويلة الاسم جدا من رحلة الصيف الماضي مع الأصدقاء.jpg", portrait), file("logo.png", logo, "image/png"), file("bad.jpg", Buffer.from("x"))], 2);
    await goal(page, "Fit an upload size limit");
    await page.getByLabel("Or type a limit (KB)").fill("5");
    await run(page);
    await button(page, /^Compare صورة/).click();
    await sweep("batch");
  },

  "choices made before scripts load": async (page) => {
    // Holds back every script, as a slow connection would.
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route("**/*.js*", async (route) => { await gate; await route.continue(); });
    await page.goto(`${origin}${URL_PATH}`, { waitUntil: "commit" });
    await page.locator('input[name=image-goal][value="limit"]').check();
    await picker(page).setInputFiles(file("early.jpg", small));
    release();
    await page.getByRole("heading", { name: "Your image", exact: true }).waitFor();
    assert.equal(await page.getByLabel("What do you want to do?").inputValue(), "limit");
  },

  "search and sharing details": async (page) => {
    const attribute = (selector, name) => page.locator(selector).first().getAttribute(name);
    assert.match(await page.title(), /Image Compressor/);
    assert.ok((await attribute('meta[name="description"]', "content")).length > 60);
    for (const [selector, name] of [['link[rel="canonical"]', "href"], ['meta[property="og:url"]', "content"]]) assert.ok((await attribute(selector, name)).endsWith(URL_PATH));
    for (const selector of ['meta[property="og:title"]', 'meta[property="og:image"]', 'meta[name="twitter:card"]']) assert.ok(await attribute(selector, "content"));
    const data = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((text) => JSON.parse(text)["@type"]);
    assert.ok(data.includes("WebApplication") && data.includes("BreadcrumbList"), data.join());
    assert.equal(await page.locator("h1").count(), 1);
    for (const slug of ["image-converter", "mini-paint", "favicon-app-icon-generator", "aspect-ratio-calculator", "og-image-generator", "responsive-image-srcset-generator"]) assert.ok(await page.locator(`main a[href="/tools/${slug}"]`).count(), slug);
  },
};

const TIMED = "a phone photo stays responsive";
let failures = 0;
await Promise.all(engines.map(async (engine) => {
  // Firefox saves WebP files and then also shows them in a new tab. Playwright misses the save unless that is off.
  const firefoxUserPrefs = { "browser.download.viewableInternally.enabledTypes": "" };
  // A fresh browser for each case: Playwright's WebKit on Windows closes when many large pictures share one.
  const launch = () => playwright[engine].launch(engine === "firefox" ? { firefoxUserPrefs } : {});
  const chosen = Object.entries(cases).filter(([name]) => !only || only.test(name));
  const queue = chosen.filter(([name]) => name !== TIMED);
  // Two pages at a time per engine keeps the run short without crowding the computer.
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, test] = next;
      const browser = await launch();
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, reducedMotion: "reduce" });
      const page = await context.newPage();
      page.setDefaultTimeout(20_000);
      const problems = [];
      page.on("pageerror", (error) => problems.push(error.message));
      try {
        if (!name.startsWith("choices")) await page.goto(`${origin}${URL_PATH}`, { waitUntil: "networkidle" });
        await test(page, { engine });
        assert.deepEqual(problems, []);
        console.log(`ok   ${engine} ${name}`);
      } catch (error) {
        failures++;
        console.log(`FAIL ${engine} ${name}\n     ${String(error?.message ?? error).split("\n").slice(0, 14).join("\n     ")}`);
        if (output) await page.screenshot({ path: path.join(output, `FAIL-${engine}-${name.replace(/\W+/g, "-")}.png`) }).catch(() => undefined);
      } finally {
        await browser.close();
      }
    }
  };
  await Promise.all([work(), work()]);
  // Pauses are measured with nothing else running in this engine.
  queue.push(...chosen.filter(([name]) => name === TIMED));
  await work();
}));
console.log(failures ? `${failures} failed` : "All passed");
process.exitCode = failures ? 1 : 0;
