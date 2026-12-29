/** Checks the tools adapted from Delphi against a local production server:
 * QA_ORIGIN=http://127.0.0.1:3100 npm run qa:delphi-tools
 * QA_BROWSERS picks engines (default "chromium"; e.g. "chromium,firefox,webkit").
 * QA_CASE filters cases by name. QA_OUTPUT saves downloads and screenshots to an existing folder.
 */
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import JSZip from "jszip";
import * as playwright from "playwright";
import sharp from "sharp";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:3100";
const engines = (process.env.QA_BROWSERS ?? "chromium").split(",");
const only = process.env.QA_CASE ? new RegExp(process.env.QA_CASE) : null;
const output = process.env.QA_OUTPUT;
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const button = (page, name) => page.getByRole("button", { name, exact: true });
const alert = (page) => page.locator("main").getByRole("alert");
const png = (width, height, background, layers = []) => sharp({ create: { width, height, channels: 4, background } }).composite(layers).png().toBuffer();
const file = (name, buffer, mimeType = "image/png") => ({ name, mimeType, buffer });
const picker = (page) => page.locator("main input[type=file]").first();
const size = async (data) => { const { width, height } = await sharp(data).metadata(); return [width, height]; };
const pixel = async (data, x, y) => [...await sharp(data).ensureAlpha().extract({ left: x, top: y, width: 1, height: 1 }).raw().toBuffer()];

async function download(page, name) {
  const [item] = await Promise.all([page.waitForEvent("download"), button(page, name).click()]);
  const data = await readFile(await item.path());
  if (output) await writeFile(path.join(output, item.suggestedFilename()), data);
  return { name: item.suggestedFilename(), data };
}

/** Sets a long text at once, as a paste does. Playwright's fill types it line by line, which is far slower. */
async function paste(page, label, text) {
  await page.getByRole("textbox", { name: label }).evaluate((box, value) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(box, value);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  }, text);
}

/** Runs an action and waits for the next painted frame. Long texts must not freeze the page. */
async function assertQuick(page, action, limit, what) {
  const started = Date.now();
  await action();
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))));
  assert.ok(Date.now() - started < limit, `${what} took ${Date.now() - started} ms`);
}

/** Text typed while the page is still loading its scripts must not be lost. */
async function assertEarlyText(page, slug, label, text, shown) {
  const early = await page.context().newPage();
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await early.route("**/_next/static/**/*.js*", async (route) => { await held; await route.continue(); });
  await early.goto(`${origin}/tools/${slug}`, { waitUntil: "commit" });
  const box = early.getByRole("textbox", { name: label, exact: true });
  await box.fill(text);
  release();
  await shown(early);
  assert.equal(await box.inputValue(), text);
  await early.close();
}

async function unzip(data) {
  const zip = await JSZip.loadAsync(data);
  return Object.fromEntries(await Promise.all(Object.values(zip.files).map(async (entry) => [entry.name, await entry.async("nodebuffer")])));
}

const RED = "#ff0000", BLUE = "#0000ff", CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

const cases = {
  "image-splitter": async (page) => {
    await picker(page).setInputFiles(file("odd.png", await png(101, 67, RED, [{ input: await png(51, 34, BLUE), left: 50, top: 33 }])));
    await page.getByText("101 × 67 px").waitFor();
    const tiles = await unzip((await download(page, "Download all as ZIP")).data);
    assert.deepEqual(Object.keys(tiles).sort(), ["odd-1-1.png", "odd-1-2.png", "odd-2-1.png", "odd-2-2.png"]);
    assert.deepEqual(await Promise.all(Object.keys(tiles).sort().map((name) => size(tiles[name]))), [[50, 33], [51, 33], [50, 34], [51, 34]]);
    assert.deepEqual(await pixel(tiles["odd-1-1.png"], 49, 32), [255, 0, 0, 255]);
    assert.deepEqual(await pixel(tiles["odd-2-2.png"], 0, 0), [0, 0, 255, 255]);
    // A standard 12 megapixel phone photo must be accepted.
    await picker(page).setInputFiles(file("phone.jpg", await sharp({ create: { width: 4032, height: 3024, channels: 3, background: RED } }).jpeg().toBuffer(), "image/jpeg"));
    await page.getByText("4032 × 3024 px").waitFor();
    await picker(page).setInputFiles(file("notes.png", Buffer.from("not an image")));
    await alert(page).filter({ hasText: "Choose a static PNG or JPEG image." }).waitFor();
  },

  "transparent-image-trimmer": async (page) => {
    await picker(page).setInputFiles(file("logo.png", await png(60, 50, CLEAR, [{ input: await png(20, 10, RED), left: 7, top: 11 }])));
    await page.getByLabel("Transparent padding (px per side)").fill("3");
    const { data } = await download(page, "Download PNG");
    assert.deepEqual(await size(data), [26, 16]);
    assert.equal((await pixel(data, 2, 2))[3], 0);
    assert.deepEqual(await pixel(data, 3, 3), [255, 0, 0, 255]);
    await picker(page).setInputFiles(file("empty.png", await png(20, 20, CLEAR)));
    await page.getByText("This image is fully transparent.").waitFor();
    assert.equal(await button(page, "Download PNG").count(), 0);
  },

  "image-stitcher": async (page) => {
    await picker(page).setInputFiles([file("a.png", await png(30, 20, RED)), file("b.png", await png(50, 40, BLUE))]);
    await page.getByText("Output 80 × 40 px").waitFor();
    // Moving to an end disables the pressed button, so focus must go to its neighbour.
    await button(page, "Move image 1 later").focus();
    await page.keyboard.press("Enter");
    await page.getByRole("status").filter({ hasText: "a.png moved to position 2 of 2." }).waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Move image 2 earlier");
    const strip = (await download(page, "Download PNG")).data;
    assert.deepEqual(await size(strip), [80, 40]);
    assert.deepEqual(await pixel(strip, 0, 0), [0, 0, 255, 255]);
    assert.deepEqual(await pixel(strip, 60, 20), [255, 0, 0, 255]);
    assert.equal((await pixel(strip, 60, 0))[3], 0);
    await page.getByLabel("File format").selectOption("jpg");
    const jpeg = await download(page, "Download JPEG");
    assert.equal((await sharp(jpeg.data).metadata()).format, "jpeg");
    assert.ok((await pixel(jpeg.data, 65, 1)).slice(0, 3).every((value) => value > 240), "JPEG fills transparent areas with white");
    await button(page, "Remove image 2").click();
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Add images");
    await page.getByText("Output 50 × 40 px").waitFor();
  },

  "image-diff": async (page) => {
    const inputs = page.locator("main input[type=file]");
    await inputs.nth(0).setInputFiles(file("a.png", await png(20, 10, "#646464")));
    await inputs.nth(1).setInputFiles(file("b.png", await png(20, 10, "#646464", [{ input: await png(5, 4, "#828282"), left: 2, top: 3 }])));
    await page.getByText("20 of 200 pixels changed (10.00%).").waitFor();
    const map = (await download(page, "Download difference PNG")).data;
    assert.equal((await pixel(map, 2, 3))[0], 255);
    assert.equal((await pixel(map, 2, 3))[2], 0);
    assert.notEqual((await pixel(map, 0, 0))[0], 255);
    await page.getByRole("slider", { name: /Threshold/ }).fill("30");
    await page.getByText("0 of 200 pixels changed (0.00%).").waitFor();
    await inputs.nth(1).setInputFiles(file("bad.png", Buffer.from("nope")));
    await alert(page).waitFor();
  },

  "image-metadata-remover": async (page) => {
    const photo = await sharp({ create: { width: 40, height: 20, channels: 3, background: RED } }).jpeg()
      .withExif({ IFD0: { Artist: "Example Person", Orientation: "6" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "31/1 30/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "34/1 15/1 0/1" } })
      .withMetadata({ orientation: 6 }).toBuffer();
    assert.ok(photo.includes("Example Person"), "the sample must contain an author");
    const animated = await sharp(await png(8, 24, RED, [{ input: await png(8, 8, BLUE), left: 0, top: 8 }]), { raw: undefined }).gif().toBuffer();
    await picker(page).setInputFiles([file("photo.jpg", photo, "image/jpeg"), file("alpha.webp", await sharp(await png(16, 16, { r: 0, g: 255, b: 0, alpha: 0.5 })).webp({ lossless: true }).withExif({ IFD0: { Artist: "Example Person" } }).toBuffer(), "image/webp"), file("still.gif", animated, "image/gif")]);
    await page.locator("summary").first().click();
    await page.getByText("31.500000° N, 34.250000° E").waitFor();
    await button(page, "Remove metadata").click();
    await page.getByRole("status").filter({ hasText: "3 of 3 images ready to download." }).waitFor();
    const cleaned = await unzip((await download(page, "Download cleaned images as ZIP")).data);
    const jpeg = cleaned["01-photo-cleaned.jpg"];
    assert.ok(!jpeg.includes("Example Person"));
    assert.equal((await sharp(jpeg).metadata()).orientation, 6);
    assert.deepEqual(await sharp(jpeg).raw().toBuffer(), await sharp(photo).raw().toBuffer());
    const webp = cleaned["02-alpha-cleaned.webp"];
    assert.ok(!webp.includes("Example Person"));
    assert.ok(Math.abs((await pixel(webp, 5, 5))[3] - 128) <= 1, "transparency is kept");
    assert.deepEqual(await sharp(cleaned["03-still-cleaned.gif"]).raw().toBuffer(), await sharp(animated).raw().toBuffer());
    await picker(page).setInputFiles(file("cut.jpg", photo.subarray(0, 60), "image/jpeg"));
    await alert(page).filter({ hasText: "incomplete or malformed" }).waitFor();
  },

  "svg-optimizer": async (page) => {
    const svg = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" version="1.1" inkscape:version="1.3" viewBox="0 0 120 80" width="120" height="80"><!-- note --><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient><clipPath id="c"><circle cx="60.0000" cy="40.0000" r="30.0000"/></clipPath></defs><g inkscape:label="Layer 1"><rect width="120.0000" height="80.0000" fill="url(#g)" clip-path="url(#c)"/></g></svg>`;
    await picker(page).setInputFiles(file("art.svg", Buffer.from(svg), "image/svg+xml"));
    await button(page, "Optimize SVG").click();
    const { data } = await download(page, "Download SVG");
    assert.ok(data.length < svg.length && !data.includes("inkscape"));
    assert.deepEqual(await sharp(data).ensureAlpha().raw().toBuffer(), await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer(), "the artwork must look identical");
    await page.getByLabel("SVG input").fill('<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(https://example.com/x)"/></svg>');
    await button(page, "Optimize SVG").click();
    await alert(page).filter({ hasText: "Only local #id references" }).waitFor();
    assert.equal(await button(page, "Download SVG").count(), 0);
  },

  "cron-expression-builder": async (page) => {
    await page.getByRole("textbox", { name: "Cron expression" }).fill("30 1 * * *");
    await page.getByLabel("Schedule time zone").fill("Europe/London");
    // Clocks go forward on 28 March 2027, so 01:30 does not exist that day.
    await page.getByLabel(/Start after/).fill("2027-03-26T12:00");
    await button(page, "Calculate next runs").click();
    await page.getByRole("heading", { name: "Next runs in Europe/London" }).waitFor();
    const runs = () => page.locator("section[aria-label='Next runs'] time").evaluateAll((els) => els.map((el) => el.dateTime.slice(0, 16)));
    assert.deepEqual((await runs()).slice(0, 2), ["2027-03-27T01:30", "2027-03-29T00:30"]);
    // Clocks go back on 31 October 2027, so 01:30 happens twice.
    await page.getByLabel(/Start after/).fill("2027-10-30T12:00");
    await button(page, "Calculate next runs").click();
    await page.getByRole("heading", { name: "Next runs in Europe/London" }).waitFor();
    assert.deepEqual((await runs()).slice(0, 3), ["2027-10-31T00:30", "2027-10-31T01:30", "2027-11-01T01:30"]);
    await page.getByRole("textbox", { name: "Cron expression" }).fill("61 1 * * *");
    await alert(page).waitFor();
    assert.ok(await button(page, "Calculate next runs").isDisabled());
    await page.getByText("Out of range").waitFor();
  },

  "barcode-generator": async (page) => {
    await page.getByLabel("Barcode type").selectOption("ean13");
    await page.getByLabel("Barcode value").fill("590123412345");
    await page.getByText("5901234123457").waitFor();
    await download(page, "Download SVG");
    const single = await download(page, "Download PNG");
    assert.equal((await sharp(single.data).metadata()).format, "png");
    await page.getByLabel("Barcode value").fill("5901234123450");
    await alert(page).filter({ hasText: "The check digit should be 7." }).waitFor();
    await page.getByLabel("Barcode type").selectOption("code128");
    await page.getByLabel("Batch mode").check();
    await page.getByLabel(/Barcode values/).fill("INV-1\nINV-2");
    await page.getByText("First of 2").waitFor();
    assert.deepEqual(Object.keys(await unzip((await download(page, "Download PNG ZIP")).data)), ["barcode-01.png", "barcode-02.png"]);
  },

  "subtitle-converter": async (page) => {
    await assertEarlyText(page, "subtitle-converter", "Paste or edit subtitles", "1\n00:00:01,000 --> 00:00:02,000\nEarly", (early) => early.getByText("1 cue ·").waitFor());
    const arabic = "1\r\n00:00:01,000 --> 00:00:03,000\r\nمرحبًا بكم\r\nالسطر الثاني <3\r\n\r\n2\r\n00:00:04,000 --> 00:00:05,000\r\nشكرًا\r\n";
    await picker(page).setInputFiles(file("arabic.srt", Buffer.from(`\uFEFF${arabic}`), "application/x-subrip"));
    await page.getByLabel("Timing offset (seconds)").fill("-0.5");
    const { name, data } = await download(page, "Download VTT");
    assert.equal(name, "arabic.vtt");
    assert.equal(data.toString("utf8"), "WEBVTT\n\n00:00:00.500 --> 00:00:02.500\nمرحبًا بكم\nالسطر الثاني &lt;3\n\n00:00:03.500 --> 00:00:04.500\nشكرًا\n");
    // The browser's own subtitle reader must agree.
    const cues = await page.evaluate(async (vtt) => {
      const video = document.createElement("video");
      const track = document.createElement("track");
      track.src = URL.createObjectURL(new Blob([vtt], { type: "text/vtt" }));
      track.default = true;
      video.append(track);
      document.body.append(video);
      await new Promise((resolve, reject) => { track.onload = resolve; track.onerror = reject; track.track.mode = "hidden"; });
      const found = [...track.track.cues].map((cue) => [cue.startTime, cue.getCueAsHTML().textContent]);
      video.remove();
      return found;
    }, data.toString("utf8"));
    assert.deepEqual(cues, [[0.5, "مرحبًا بكم\nالسطر الثاني <3"], [3.5, "شكرًا"]]);
    const stamp = (seconds) => `${new Date(seconds * 1000).toISOString().slice(11, 19)},000`;
    const film = Array.from({ length: 2000 }, (_, i) => `${i + 1}\n${stamp(i * 2)} --> ${stamp(i * 2 + 1)}\nLine ${i}`).join("\n\n");
    await assertQuick(page, () => paste(page, "Paste or edit subtitles", film), 4000, "converting 2,000 subtitles");
    await page.getByText("2000 cues").waitFor();
    await page.getByText("The preview shows the first 200 cues.").waitFor();
    await assertQuick(page, () => page.getByRole("textbox", { name: "Paste or edit subtitles" }).press("Enter"), 2000, "typing in 2,000 subtitles");
    assert.equal((await download(page, "Download VTT")).data.toString("utf8").match(/-->/g).length, 2000);
    await page.getByLabel("Paste or edit subtitles").fill("1\n00:00:02,000 --> 00:00:01,000\nBackwards");
    await alert(page).filter({ hasText: "does not follow its start" }).waitFor();
  },

  "timecode-calculator": async (page) => {
    const result = page.getByLabel("Result timecode");
    await page.getByLabel("Frame rate").selectOption("29.97df");
    await page.getByRole("textbox", { name: "Timecode or frames" }).fill("00:10:00;00");
    await page.getByText("17982 frames").waitFor();
    await page.getByRole("textbox", { name: "Timecode or frames" }).fill("17981");
    assert.equal(await result.innerText(), "00:09:59;29");
    await page.getByRole("textbox", { name: "Timecode or frames" }).fill("00:09:00;00");
    await alert(page).filter({ hasText: "This drop-frame label is skipped." }).waitFor();
    await button(page, "Try a drop-frame example").click();
    assert.equal(await result.innerText(), "00:01:00;02");
  },

  "text-diff": async (page) => {
    await assertEarlyText(page, "text-diff", "Original text", "Typed early", async (early) => {
      await button(early, "Compare texts").click();
      await early.locator("del, td", { hasText: "Typed early" }).first().waitFor();
    });
    await page.getByLabel("Original text").fill("Tea\nCoffee with milk\nمرحبا");
    await page.getByLabel("Changed text").fill("Tea\nCoffee with oat milk\nمرحبا");
    await button(page, "Compare texts").click();
    await page.getByRole("status").filter({ hasText: "1 line removed and 1 line added." }).waitFor();
    assert.equal((await page.locator("ins").allInnerTexts()).join("").trim(), "oat");
    const { data } = await download(page, "Download differences");
    assert.equal(data.toString("utf8"), "  Tea\n- Coffee with milk\n+ Coffee with oat milk\n  مرحبا");
    // Editing must clear a result that no longer matches the text.
    await page.getByLabel("Changed text").fill("Tea\nCoffee with milk\nمرحبا");
    assert.equal(await page.locator("main table").count(), 0);
    await button(page, "Compare texts").click();
    await page.getByText("The two texts are the same.").waitFor();
    const long = Array.from({ length: 3000 }, (_, i) => `Line ${i}`).join("\n");
    await assertQuick(page, () => paste(page, "Original text", long), 3000, "adding 3,000 lines");
    await assertQuick(page, () => paste(page, "Changed text", long.replace("Line 1500", "Changed")), 3000, "adding 3,000 changed lines");
    await assertQuick(page, () => button(page, "Compare texts").click(), 3000, "comparing 3,000 lines");
    await page.getByRole("status").filter({ hasText: "1 line removed and 1 line added." }).waitFor();
    await assertQuick(page, () => page.getByRole("textbox", { name: "Changed text" }).press("a"), 2000, "typing after a comparison");
    await paste(page, "Changed text", "a\n".repeat(5001));
    await button(page, "Compare texts").click();
    await alert(page).filter({ hasText: "Use up to 5,000 lines" }).waitFor();
  },

  "unicode-inspector": async (page) => {
    await assertEarlyText(page, "unicode-inspector", "Text to inspect", "z\u200b", (early) => early.getByText("Hidden characters: 1").waitFor());
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.getByLabel("Text to inspect").fill("p\u0430y\u200b é");
    await page.getByText("LATIN SMALL LETTER E WITH ACUTE").waitFor();
    await page.getByText("CYRILLIC SMALL LETTER A", { exact: true }).waitFor();
    assert.equal(requests.filter((url) => url.endsWith("/data/unicode-names.txt")).length, 1);
    assert.ok(!requests.some((url) => /y%E2%80%8B|%D0%B0|y\u200b/i.test(url)), "the text must not be sent");
    await button(page, "Remove hidden characters").click();
    await page.getByRole("status").filter({ hasText: "1 hidden or direction character removed." }).waitFor();
    assert.equal(await page.getByLabel("Text to inspect").inputValue(), "p\u0430y é");
    await page.getByLabel("Text to inspect").fill("a".repeat(150));
    await button(page, "Show more").click();
    assert.equal(await page.locator("section[aria-labelledby=unicode-list] li").count(), 150);
  },

  "number-base-converter": async (page) => {
    const results = page.locator("section[aria-labelledby=base-results]");
    await page.getByLabel("Number to convert").fill("18446744073709551617");
    assert.match(await results.innerText(), /1 0000 0000 0000 0001/);
    await page.getByLabel("Number to convert").fill("0b1010");
    await page.getByText("Read as binary (base 2) because of its prefix.").waitFor();
    await page.getByLabel("Number to convert").fill("12.5");
    await alert(page).filter({ hasText: "Enter a whole number" }).waitFor();
    assert.equal(await results.locator("li").count(), 0);
  },

  "http-status-codes": async (page) => {
    await page.getByLabel("Search by code or words").fill("502");
    await page.getByRole("status").filter({ hasText: "1 code found." }).waitFor();
    await page.getByRole("heading", { name: "502 Bad Gateway" }).waitFor();
    await page.getByLabel("Search by code or words").fill("zzz");
    await button(page, "Show all codes").click();
    await page.getByRole("status").filter({ hasText: "63 codes found." }).waitFor();
  },

  "morse-code-translator": async (page) => {
    await assertEarlyText(page, "morse-code-translator", "Text", "SOS", (early) => early.waitForFunction(() => [...document.querySelectorAll("main textarea")].some((box) => box.value === "... --- ...")));
    await page.getByLabel("Text", { exact: true }).fill("SOS 👋");
    assert.equal(await page.getByLabel("Morse code result").inputValue(), "... --- ...");
    await page.getByRole("status").filter({ hasText: "there is no Morse code for: 👋" }).waitFor();
    // Playwright's WebKit for Windows has no Web Audio, so there the tool must explain that.
    const audio = await page.evaluate(() => typeof AudioContext !== "undefined");
    await button(page, "Play sound").click();
    if (audio) await button(page, "Stop sound").click();
    else await alert(page).filter({ hasText: "This browser cannot play the sound." }).waitFor();
    await button(page, "Play sound").waitFor();
    await page.getByLabel("Direction").selectOption("decode");
    await page.getByRole("textbox", { name: "Morse code", exact: true }).fill(".... .. / ........");
    assert.equal(await page.getByLabel("Text result").inputValue(), "HI \ufffd");
    // A short message must stop by itself.
    if (audio) {
      await page.getByRole("textbox", { name: "Morse code", exact: true }).fill(". .");
      await button(page, "Play sound").click();
      await button(page, "Stop sound").waitFor();
      await button(page, "Play sound").waitFor();
    }
  },

  "nato-phonetic-alphabet": async (page) => {
    await page.getByLabel("Text to spell out").fill("Jo-7 م");
    await page.getByLabel("Say which letters are capitals").check();
    const words = await page.locator("section[aria-labelledby=nato-result] strong").allInnerTexts();
    assert.deepEqual(words, ["Capital Juliett", "Oscar", "Hyphen", "Seven", "Space", "No code word"]);
    await page.getByRole("status").filter({ hasText: "No code word for: م" }).waitFor();
  },
};

/** Fill each tool with a working example, so that layout and accessibility cover the results too. */
async function fill(page, slug) {
  if (slug === "cron-expression-builder") await button(page, "Calculate next runs").click();
  else if (slug === "timecode-calculator") await button(page, "Try a drop-frame example").click();
  else if (slug !== "http-status-codes") await button(page, "Try an example").click();
  if (slug === "svg-optimizer") await button(page, "Optimize SVG").click();
  if (slug === "image-metadata-remover") await button(page, "Remove metadata").click();
  const ready = { "svg-optimizer": "Download SVG", "image-metadata-remover": "Download cleaned image 1", "image-splitter": "Download all as ZIP", "transparent-image-trimmer": "Download PNG", "image-stitcher": "Download PNG", "image-diff": "Download difference PNG", "barcode-generator": "Download PNG", "subtitle-converter": "Download VTT", "timecode-calculator": "Copy timecode", "cron-expression-builder": "Copy expression", "text-diff": "Download differences", "unicode-inspector": "Remove hidden characters", "number-base-converter": "Copy", "morse-code-translator": "Play sound", "nato-phonetic-alphabet": "Copy words" };
  if (slug === "unicode-inspector") await page.getByText("ZERO WIDTH SPACE").first().waitFor();
  if (ready[slug]) await page.waitForFunction((name) => [...document.querySelectorAll("main button")].some((el) => el.textContent.trim().startsWith(name) && !el.disabled), ready[slug]);
}

async function open(browser, slug, options = {}) {
  const context = await browser.newContext({ acceptDownloads: true, reducedMotion: "reduce", ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && /hydrat|react/i.test(message.text())) problems.push(message.text()); });
  // The tools promise that files stay on the device.
  page.on("request", (request) => { if (request.method() !== "GET" && !/vercel|analytics|\/api\/(?:usage|events)/.test(request.url())) problems.push(`sent ${request.method()} ${request.url()}`); });
  await page.goto(`${origin}/tools/${slug}`, { waitUntil: "load", timeout: 45_000 });
  await page.waitForFunction(() => { const el = document.querySelector("[data-tool-workspace] :is(button, input:not([type=file]), textarea, select)"); return el && Object.keys(el).some((key) => key.startsWith("__react")); });
  return { page, context, problems };
}

async function appearance(browser, slug, width, mode) {
  const { page, context, problems } = await open(browser, slug, { viewport: { width, height: 900 }, colorScheme: mode });
  await page.evaluate((value) => { document.documentElement.dataset.mode = value; }, mode);
  await fill(page, slug);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(wide <= 1, `${slug} is ${wide}px too wide at ${width}px`);
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  const { violations } = await new AxeBuilder({ page }).include("main").withTags(AXE_TAGS).analyze();
  if (output) await page.screenshot({ path: path.join(output, `${slug}-${width}-${mode}.png`), fullPage: true });
  assert.deepEqual(violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 4).map((n) => [n.target, n.failureSummary]) })), [], `axe ${slug} ${width} ${mode}`);
  assert.deepEqual(problems, []);
  await context.close();
}

let failed = 0, passed = 0;
for (const engine of engines) {
  const browser = await playwright[engine].launch({ executablePath: engine === "chromium" ? process.env.QA_CHROMIUM || undefined : undefined });
  const jobs = Object.entries(cases).flatMap(([slug, run]) => [
    [`${slug} works`, async () => {
      const { page, context, problems } = await open(browser, slug);
      await run(page);
      assert.deepEqual(problems, []);
      await context.close();
    }],
    ...[[320, "light"], [320, "dark"], [1440, "light"], [1440, "dark"]].map(([width, mode]) => [`${slug} ${width}px ${mode}`, () => appearance(browser, slug, width, mode)]),
  ]).filter(([name]) => !only || only.test(name));
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      try { await job[1](); passed++; } catch (error) { failed++; console.error(`FAIL ${engine} ${job[0]}: ${error.message}\n${error.stack?.split("\n").find((line) => line.includes("delphi-tools.mjs")) ?? ""}`); }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
}
console.log(`${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
