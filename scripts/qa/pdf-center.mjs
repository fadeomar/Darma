// Browser suite for the one-step PDF tools. See scripts/qa/README.md.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { deflateSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import JSZip from "jszip";
import { degrees, PDFDocument, PDFName, PDFRawStream, rgb } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import * as playwright from "playwright";
import { addMoreCases } from "./pdf-center-cases.mjs";

const ORIGIN = new URL(process.env.QA_ORIGIN ?? "http://127.0.0.1:3100").origin;
const ENGINE = process.env.QA_BROWSER ?? "chromium";
const OUTPUT = resolve(process.env.QA_OUTPUT ?? join(tmpdir(), "darma-pdf-center"));
const ONLY = process.env.QA_CASE && new RegExp(process.env.QA_CASE);
const IMAGES = "/tools/pdf-to-images";
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const MARKER = "SECRET-QZX-90817";
await mkdir(OUTPUT, { recursive: true });

// ---------------------------------------------------------------- fixtures

const file = (name, bytes, mimeType = "application/pdf") => ({ name, mimeType, buffer: Buffer.from(bytes) });
const samples = JSON.parse(await readFile(new URL("./fixtures/pdf-samples.json", import.meta.url), "utf8"));
const sample = (key, name = `${key}.pdf`) => file(name, Buffer.from(samples[key], "base64"));

/** Every page has a red block in its top left corner as displayed, and a page colour of its own. */
const COLORS = [[0, 0.4, 1], [0, 0.7, 0.2], [1, 0.8, 0], [0.6, 0.2, 0.8], [0.2, 0.8, 0.8]];
async function makePdf(pages) {
  const pdf = await PDFDocument.create();
  pages.forEach(({ size = [420, 540], rotate = 0 }, index) => {
    const page = pdf.addPage(size);
    const [width, height] = size;
    page.setRotation(degrees(rotate));
    page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(...COLORS[index % COLORS.length]) });
    const at = { 0: [0, height - 60], 90: [0, 0], 180: [width - 60, 0], 270: [width - 60, height - 60] }[rotate];
    page.drawRectangle({ x: at[0], y: at[1], width: 60, height: 60, color: rgb(1, 0, 0) });
  });
  return Buffer.from(await pdf.save());
}
const MIXED = [{ size: [420, 540] }, { size: [600, 300] }, { size: [400, 600], rotate: 90 }, { size: [300, 300], rotate: 180 }, { size: [612, 792], rotate: 270 }];
const mixed = file("mixed.pdf", await makePdf(MIXED));
const arabic = file("دليل الحديقة.pdf", await makePdf([{}, {}]));
const long = file("long.pdf", await makePdf(Array.from({ length: 100 }, () => ({ size: [595, 842] }))));

/** A small file whose page expands to 600 MB. */
async function makeBomb() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([300, 300]);
  const data = deflateSync(Buffer.alloc(600 * 1024 * 1024, 32), { level: 1 });
  page.node.set(PDFName.of("Contents"), pdf.context.register(PDFRawStream.of(pdf.context.obj({ Filter: "FlateDecode" }), data)));
  return Buffer.from(await pdf.save());
}

/** Page size in pixels at a resolution, with its rotation applied. */
function expectedSize({ size: [width, height], rotate = 0 }, dpi) {
  const [w, h] = rotate % 180 ? [height, width] : [width, height];
  return [Math.floor(w * dpi / 72 + 0.001), Math.floor(h * dpi / 72 + 0.001)];
}

// ----------------------------------------------------------------- helpers

const picker = (page) => page.locator('input[type="file"]');
const convert = (page) => page.getByRole("button", { name: /^Convert/ });
const ready = (page) => page.getByRole("heading", { name: /^Your images? (is|are) ready$/ });
const settings = (page) => page.getByRole("form", { name: "Image settings" });
const alert = (page) => page.locator("main").getByRole("alert");
const zipButton = (page) => page.getByRole("button", { name: "Download all as ZIP" });

async function open(page, pdf) {
  await page.goto(ORIGIN + IMAGES, { waitUntil: "load", timeout: 120000 });
  // Choices made before hydration do nothing.
  await page.waitForFunction(() => {
    const input = document.querySelector('input[type="file"]');
    return input && Object.keys(input).some((key) => key.startsWith("__react"));
  }, undefined, { timeout: 60000 });
  await page.waitForTimeout(300);
  if (pdf) await choose(page, pdf);
}
async function choose(page, pdf) {
  await picker(page).setInputFiles(pdf);
  await settings(page).waitFor({ timeout: 25000 });
}
async function run(page) {
  await convert(page).click();
  await ready(page).waitFor({ timeout: 90000 });
}
async function save(page, trigger) {
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 40000 }), trigger()]);
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}
async function saveZip(page) {
  const { name, bytes } = await save(page, () => zipButton(page).click());
  const zip = await JSZip.loadAsync(bytes);
  return { name, entries: await Promise.all(Object.values(zip.files).map(async (entry) => ({ name: entry.name, bytes: await entry.async("nodebuffer") }))) };
}

/** Decodes an image and reads its type, size and the colour at some points. */
async function inspect(page, bytes, points = []) {
  const type = bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : bytes.subarray(1, 4).toString() === "PNG" ? "image/png" : "unknown";
  const result = await page.evaluate(async ({ data, type, points }) => {
    const image = new Image();
    image.src = `data:${type};base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    return { size: [canvas.width, canvas.height], colors: points.map(([x, y]) => [...context.getImageData(Math.min(canvas.width - 1, Math.floor(x * canvas.width)), Math.min(canvas.height - 1, Math.floor(y * canvas.height)), 1, 1).data].slice(0, 3)) };
  }, { data: bytes.toString("base64"), type, points });
  return { type, ...result };
}
const near = (actual, wanted, message) => assert.ok(actual.every((value, at) => Math.abs(value - wanted[at]) <= 12), `${message}: ${actual} is not ${wanted}`);
const bytesOf = (color) => color.map((value) => Math.round(value * 255));

async function axe(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return violations.map((item) => `${item.id}: ${item.nodes.slice(0, 3).map((node) => node.target.join(" ")).join(" | ")}`);
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// ------------------------------------------------------------------- cases

const cases = [];
const add = (id, body, options = {}) => cases.push({ id, body, viewport: DESKTOP, ...options });

for (const [format, type] of [["JPG", "image/jpeg"], ["PNG", "image/png"]]) {
  add(`IMG-output-${format.toLowerCase()}`, async (page) => {
    await open(page, mixed);
    await page.getByRole("radio", { name: new RegExp(`^${format}`) }).check();
    await run(page);
    const zip = await saveZip(page);
    assert.equal(zip.name, "mixed-images.zip");
    assert.deepEqual(zip.entries.map((entry) => entry.name), MIXED.map((_, at) => `mixed-page-${at + 1}.${format.toLowerCase()}`));
    for (const [at, entry] of zip.entries.entries()) {
      const image = await inspect(page, entry.bytes, [[0.03, 0.03], [0.5, 0.9]]);
      assert.equal(image.type, type);
      assert.deepEqual(image.size, expectedSize(MIXED[at], 150), `page ${at + 1} size`);
      near(image.colors[0], [255, 0, 0], `page ${at + 1} is upright`);
      near(image.colors[1], bytesOf(COLORS[at]), `page ${at + 1} is the right page`);
    }
  });
}

add("IMG-range-and-single", async (page) => {
  await open(page, mixed);
  await page.getByRole("radio", { name: "Choose pages" }).check();
  const range = page.getByRole("textbox", { name: "Page numbers" });
  for (const wrong of ["", "0", "6", "3-1", "abc"]) {
    await range.fill(wrong);
    await convert(page).click();
    assert.match(await alert(page).textContent(), /from 1 to 5/);
    assert.equal(await range.evaluate((node) => document.activeElement === node), true, "focus returns to the field");
  }
  await range.fill("2, 4-5");
  await page.getByRole("combobox", { name: "Resolution" }).selectOption("300");
  await run(page);
  assert.equal(await page.locator("section[aria-labelledby='pdf-image-result'] li").count(), 3);
  const { name, bytes } = await save(page, () => page.getByRole("button", { name: "Download page 4" }).click());
  assert.equal(name, "mixed-page-4.jpg");
  assert.deepEqual((await inspect(page, bytes)).size, expectedSize(MIXED[3], 300));
  await range.fill("1");
  await run(page);
  assert.equal(await zipButton(page).count(), 0, "one image needs no ZIP");
});

add("IMG-quality", async (page) => {
  await open(page, sample("jpeg2000"));
  const sizes = [];
  for (const quality of ["0.7", "0.95"]) {
    await page.getByRole("combobox", { name: "JPG quality" }).selectOption(quality);
    await run(page);
    sizes.push((await save(page, () => page.getByRole("button", { name: /^Download page 1/ }).click())).bytes.length);
  }
  assert.ok(sizes[0] < sizes[1], `${sizes}`);
});

add("IMG-arabic-names", async (page) => {
  await open(page, arabic);
  assert.equal(await page.locator("bdi").first().textContent(), "دليل الحديقة.pdf");
  await run(page);
  const one = await save(page, () => page.getByRole("button", { name: "Download page 2" }).click());
  assert.equal(one.name, "دليل-الحديقة-page-2.jpg");
  const zip = await saveZip(page);
  assert.equal(zip.name, "دليل-الحديقة-images.zip");
  assert.deepEqual(zip.entries.map((entry) => entry.name), ["دليل-الحديقة-page-1.jpg", "دليل-الحديقة-page-2.jpg"]);
});

add("IMG-scan-formats", async (page) => {
  // These come out blank when the pdf.js image decoders are missing.
  for (const [key, inside, outside] of [["jpeg2000", [220, 30, 30], [20, 60, 200]], ["fax", [0, 0, 0], [255, 255, 255]]]) {
    await open(page, sample(key));
    await run(page);
    const { bytes } = await save(page, () => page.getByRole("button", { name: /^Download page 1/ }).click());
    const image = await inspect(page, bytes, [[0.5, 0.5], [0.03, 0.03]]);
    near(image.colors[0], inside, `${key} picture`);
    near(image.colors[1], outside, `${key} background`);
  }
});

add("IMG-large-page", async (page) => {
  await open(page, file("poster.pdf", await makePdf([{ size: [2384, 3370] }])));
  await page.getByRole("combobox", { name: "Resolution" }).selectOption("300");
  assert.match(await page.locator("#pdf-image-size").textContent(), /too large for 300 dpi/);
  await run(page);
  assert.match(await page.locator("main").textContent(), /Page 1 is very large, so we used a lower resolution/);
  const { bytes } = await save(page, () => page.getByRole("button", { name: /^Download page 1/ }).click());
  const { size, colors } = await inspect(page, bytes, [[0.01, 0.01], [0.9, 0.9]]);
  assert.ok(size[0] * size[1] <= 4096 * 4096 && size[0] * size[1] > 16_000_000, `${size}`);
  near(colors[0], [255, 0, 0], "top left");
  near(colors[1], bytesOf(COLORS[0]), "bottom right is drawn");
});

add("IMG-bad-files", async (page) => {
  await open(page);
  const good = await makePdf([{}]);
  const wrong = [
    [file("photo.pdf", Buffer.from("\x89PNG\r\n\x1a\n not a pdf")), /not a PDF/],
    [file("empty.pdf", Buffer.alloc(0)), /empty/],
    [file("garbage.pdf", Buffer.from(`%PDF-1.7\n${"not a pdf ".repeat(300)}`)), /damaged/],
    [file("cut.pdf", good.subarray(0, Math.floor(good.length / 2))), /damaged/],
    [sample("password"), /has a password/],
    [file("many.pdf", await makePdf(Array.from({ length: 301 }, () => ({ size: [50, 50] })))), /limit is 300/],
    [file("huge.pdf", Buffer.concat([good, Buffer.alloc(50 * 1024 * 1024)])), /limit is 50 MB/],
  ];
  for (const [pdf, message] of wrong) {
    // Playwright cannot pass more than 50 MB from memory.
    if (pdf.buffer.length > 50 * 1024 * 1024) {
      const path = join(OUTPUT, `huge-${ENGINE}.pdf`);
      await writeFile(path, pdf.buffer);
      await picker(page).setInputFiles(path);
    } else await picker(page).setInputFiles(pdf);
    await alert(page).filter({ hasText: message }).waitFor({ timeout: 20000 });
    assert.equal(await settings(page).count(), 0);
    assert.ok(!(await alert(page).textContent()).includes(pdf.name));
  }
  await choose(page, mixed);
  assert.equal(await alert(page).count(), 0, "a good file clears the error");
  await run(page);
  // Opens without a password in every reader, so it can be converted.
  await choose(page, sample("restricted"));
  await run(page);
});

add("IMG-cancel", async (page) => {
  await open(page, long);
  await page.getByRole("combobox", { name: "Resolution" }).selectOption("300");
  await convert(page).click();
  await page.waitForFunction(() => Number(document.querySelector("progress")?.value) >= 2, undefined, { timeout: 30000 });
  const started = Date.now();
  await page.getByRole("button", { name: "Cancel" }).click();
  await convert(page).waitFor();
  const cancelMs = Date.now() - started;
  assert.ok(cancelMs < 1000, `cancel took ${cancelMs} ms`);
  await page.waitForTimeout(1500);
  assert.equal(await ready(page).count(), 0, "no result arrives later");
  assert.equal(await convert(page).evaluate((node) => document.activeElement === node), true, "focus returns to Convert");
  assert.equal(page.workers().length, 0, "the worker has ended");
  await page.getByRole("radio", { name: "Choose pages" }).check();
  await page.getByRole("textbox", { name: "Page numbers" }).fill("7");
  await run(page);
  return { cancelMs };
}, { alone: true });

add("IMG-cancel-hostile", async (page) => {
  await open(page, file("bomb.pdf", await makeBomb()));
  await convert(page).click();
  await page.waitForTimeout(1200);
  const started = Date.now();
  await page.getByRole("button", { name: "Cancel" }).click();
  await convert(page).waitFor();
  const took = Date.now() - started;
  assert.ok(took < 1000, `cancel took ${took} ms`);
  // Browsers may take a few seconds to end a worker that is in the middle of something.
  for (let i = 0; i < 50 && page.workers().length; i += 1) await page.waitForTimeout(100);
  assert.equal(page.workers().length, 0, "the busy worker was ended");
  await choose(page, mixed);
  await run(page);
}, { engines: ["chromium", "firefox"], alone: true });

add("IMG-private-and-offline", async (page) => {
  const requests = [];
  const logs = [];
  page.on("request", (request) => requests.push([request.method(), request.url(), request.postData() ?? ""]));
  page.on("console", (message) => logs.push(message.text()));
  await open(page, file(`${MARKER}.pdf`, await makePdf([{}, {}, {}])));
  await page.context().setOffline(true);
  const before = requests.length;
  await run(page);
  const zip = await saveZip(page);
  await save(page, () => page.getByRole("button", { name: "Download page 1" }).click());
  assert.equal(zip.entries.length, 3);
  const during = requests.slice(before).filter(([, url]) => !/^(blob|data):/.test(url));
  assert.deepEqual(during, [], "converting and saving need no connection");
  for (const [method, url, body] of requests) {
    if (/^(blob|data):/.test(url)) continue;
    assert.ok(!`${url}${body}`.toLowerCase().includes(MARKER.toLowerCase()), url);
    if (new URL(url).origin === ORIGIN) assert.equal(method, "GET", url);
  }
  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.title, window.location.href]));
  assert.ok(!stored.toLowerCase().includes(MARKER.toLowerCase()), "nothing is stored");
  assert.ok(!logs.join().toLowerCase().includes(MARKER.toLowerCase()), "nothing is logged");
});

add("IMG-cleanup", async (page) => {
  await page.addInitScript(() => {
    window.__live = 0;
    const [create, revoke, timer] = [URL.createObjectURL, URL.revokeObjectURL, window.setTimeout];
    URL.createObjectURL = (blob) => { window.__live += 1; return create.call(URL, blob); };
    URL.revokeObjectURL = (url) => { window.__live -= 1; revoke.call(URL, url); };
    // Download links are kept for a while on purpose. Shortened here.
    window.setTimeout = (run, delay, ...rest) => timer.call(window, run, delay === 40000 ? 400 : delay, ...rest);
  });
  await open(page, mixed);
  await run(page);
  assert.equal(await page.evaluate(() => window.__live), 5);
  await saveZip(page);
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__live), 5, "only the pictures on the page are kept");
  await choose(page, arabic);
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__live), 0);
  assert.equal(page.workers().length, 1, "one worker for the open file");
  await page.locator("header a[href='/tools']").first().click();
  await page.waitForURL("**/tools");
  await page.waitForTimeout(700);
  assert.equal(page.workers().length, 0, "leaving ends the worker");
});

add("IMG-keyboard", async (page) => {
  await open(page);
  const button = page.getByRole("button", { name: "Choose a PDF", exact: true });
  await button.focus();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.keyboard.press("Enter")]);
  await chooser.setFiles(mixed);
  await settings(page).waitFor();
  await page.waitForFunction(() => document.activeElement?.id === "pdf-image-file");
  await page.getByRole("radio", { name: /^JPG/ }).focus();
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.getByRole("radio", { name: /^PNG/ }).isChecked(), true);
  await page.keyboard.press("Enter");
  await ready(page).waitFor({ timeout: 60000 });
  await page.waitForFunction(() => document.activeElement?.id === "pdf-image-result");
});

add("IMG-drop", async (page) => {
  await open(page);
  const drag = async (type, name, bytes, mime) => {
    const data = await page.evaluateHandle(([name, text, mime]) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob(text), (char) => char.charCodeAt(0))], name, { type: mime }));
      return transfer;
    }, [name, bytes.toString("base64"), mime]);
    await page.dispatchEvent("main", type, { dataTransfer: data });
  };
  await drag("dragover", "a.png", Buffer.from("x"), "image/png");
  await page.getByRole("heading", { name: "Only PDF files can be opened" }).waitFor();
  await drag("drop", mixed.name, mixed.buffer, "application/pdf");
  await settings(page).waitFor();
}, { engines: ["chromium", "firefox"] });

for (const theme of ["light", "dark"]) {
  for (const [name, viewport] of [["desktop", DESKTOP], ["phone", PHONE]]) {
    add(`IMG-accessible-${theme}-${name}`, async (page, shot) => {
      const issues = [];
      const check = async (state) => {
        issues.push(...(await axe(page)).map((issue) => `${state} ${issue}`));
        assert.ok(await overflow(page) <= 0, `${state} scrolls sideways`);
        await shot(state);
      };
      await open(page);
      await check("start");
      await picker(page).setInputFiles(sample("password"));
      await alert(page).waitFor();
      await check("error");
      await choose(page, mixed);
      await page.getByRole("radio", { name: "Choose pages" }).check();
      await convert(page).click();
      await alert(page).waitFor();
      await check("range-error");
      await page.getByRole("radio", { name: "All 5 pages" }).check();
      await run(page);
      await check("done");
      assert.deepEqual(issues, []);
    }, { viewport, theme, touch: name === "phone" });
  }
}

for (const width of [320, 768, 1024]) {
  add(`IMG-layout-${width}`, async (page, shot) => {
    await open(page, file(`${"a-very-long-file-name-without-spaces".repeat(4)}.pdf`, await makePdf(MIXED)));
    await page.getByRole("radio", { name: "Choose pages" }).check();
    assert.ok(await overflow(page) <= 0, "ready state");
    await page.getByRole("radio", { name: "All 5 pages" }).check();
    await run(page);
    assert.ok(await overflow(page) <= 0, "done state");
    const small = await page.locator("main button:visible, main select:visible").evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()).filter((box) => box.width < 24 || box.height < 24).length);
    assert.equal(small, 0, "controls are at least 24 px");
    await shot("done");
  }, { viewport: { width, height: 740 }, touch: width === 320 });
}

add("IMG-speed-100-pages", async (page) => {
  await open(page, long);
  // Records the longest time the page could not respond.
  await page.evaluate(() => { let last = performance.now(); window.__gap = 0; setInterval(() => { const now = performance.now(); window.__gap = Math.max(window.__gap, now - last); last = now; }, 20); });
  const started = Date.now();
  await run(page);
  const seconds = (Date.now() - started) / 1000;
  const more = await page.evaluate(() => ({ longestPause: Math.round(window.__gap), heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null }));
  const zip = await saveZip(page);
  assert.equal(zip.entries.length, 100);
  assert.equal(zip.entries[9].name, "long-page-010.jpg");
  return { seconds, ...more };
}, { alone: true });

// ------------------------------------------------- hub and one-step tools

async function openTool(page, id, pdf) {
  await page.goto(`${ORIGIN}/tools/${id}`, { waitUntil: "load", timeout: 120000 });
  await page.waitForFunction(() => {
    const input = document.querySelector('main input');
    return input && Object.keys(input).some((key) => key.startsWith("__react"));
  }, undefined, { timeout: 60000 });
  await page.waitForTimeout(300);
  if (pdf) {
    await picker(page).setInputFiles(pdf);
    await page.getByRole("form").waitFor({ timeout: 25000 });
  }
}
const submit = (page) => page.getByRole("form").locator('button[type="submit"]').click();
const result = (page) => page.locator("section[aria-labelledby$='-result']");
async function finish(page) {
  await submit(page);
  await result(page).waitFor({ timeout: 60000 });
}
const saveOne = (page) => save(page, () => result(page).getByRole("button", { name: "Download", exact: true }).click());

/** What a reader shows: text and size of each page. */
async function readPdf(bytes) {
  const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    const { width, height } = page.getViewport({ scale: 1 });
    pages.push({ text: (await page.getTextContent()).items.map((item) => item.str).join(" ").replace(/\s+/g, " ").trim(), size: [Math.round(width), Math.round(height)] });
  }
  const { info } = await pdf.getMetadata();
  await pdf.loadingTask.destroy();
  return { pages, info };
}
async function textPdf(count) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont("Helvetica");
  for (let index = 1; index <= count; index += 1) pdf.addPage([420, 540]).drawText(`Body ${index}`, { x: 40, y: 270, size: 14, font });
  pdf.setAuthor(MARKER);
  return Buffer.from(await pdf.save());
}
const report = file("تقرير Report.pdf", await textPdf(6));

/** Opens a PDF in PDF to Images and returns the colours of a page. */
async function look(page, bytes, points) {
  await open(page, file("look.pdf", bytes));
  await page.getByRole("radio", { name: /^PNG/ }).check();
  await run(page);
  const image = await save(page, () => page.getByRole("button", { name: /^Download page 1/ }).click());
  return (await inspect(page, image.bytes, points)).colors;
}

/** A picture with smooth colour and grain, so it compresses like a photo. */
const photo = (page, { width, height, type = "image/jpeg", clear = false }) => page.evaluate(({ width, height, type, clear }) => {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d");
  const image = context.createImageData(width, height);
  let seed = 7;
  for (let at = 0; at < image.data.length; at += 4) {
    const x = (at / 4) % width / width;
    const y = Math.floor(at / 4 / width) / height;
    seed = (seed * 16807) % 2147483647;
    const grain = (seed / 2147483647 - 0.5) * 24;
    image.data.set([200 * (1 - x) + 20 + grain, 160 * y + 40 + grain, 200 * x + 20 + grain, clear && x > 0.5 ? 0 : 255], at);
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL(type, 0.95).split(",")[1];
}, { width, height, type, clear }).then((data) => Buffer.from(data, "base64"));

add("HUB-content-and-redirects", async (page) => {
  await openTool(page, "pdf-center");
  assert.match(await page.locator("main").textContent(), /files stay on your device/);
  const links = await page.locator("main ul a").evaluateAll((nodes) => [...new Set(nodes.map((node) => node.getAttribute("href")))]);
  assert.ok(links.length >= 41, `${links.length} services`);
  assert.ok(!links.some((link) => link.includes("redact")), "redaction is held back");
  for (const link of links) assert.equal((await page.request.get(ORIGIN + link)).status(), 200, link);
  const search = page.getByRole("searchbox", { name: "What do you need to do?" });
  await search.fill("smaller");
  assert.deepEqual(await page.locator('main section[aria-labelledby^="pdf-"] ul a').evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href"))), ["/tools/compress-pdf"]);
  await search.fill("zzz");
  await page.getByText("No tool matches that.").waitFor();
  for (const tag of ["pdf", "documents", "merge", "sign", "extract", "reorder"]) {
    const response = await page.request.get(`${ORIGIN}/tools/category/${tag}`, { maxRedirects: 0 });
    assert.equal(response.status(), 308, tag);
    assert.equal(new URL(response.headers().location, ORIGIN).pathname, "/tools/pdf-center");
  }
});

add("TOOL-split", async (page) => {
  await openTool(page, "split-pdf", report);
  await submit(page);
  await alert(page).filter({ hasText: "from 1 to 6" }).waitFor();
  await page.getByRole("textbox", { name: "Pages for each new PDF" }).fill("1-2, 5");
  await finish(page);
  assert.match(await result(page).textContent(), /3 pages not included/);
  const zip = await saveZip(page);
  assert.equal(zip.name, "تقرير-report-split.zip");
  assert.deepEqual(zip.entries.map((entry) => entry.name), ["تقرير-report-pages-1-2.pdf", "تقرير-report-page-5.pdf"]);
  assert.deepEqual((await readPdf(zip.entries[0].bytes)).pages.map((item) => item.text), ["Body 1", "Body 2"]);
  await page.getByRole("radio", { name: "One PDF for each page" }).check();
  await finish(page);
  assert.equal((await saveZip(page)).entries.length, 6);
});

add("TOOL-numbers-and-watermark", async (page) => {
  await openTool(page, "pdf-page-numbers", report);
  await page.getByRole("checkbox", { name: /first page without a number/ }).check();
  await finish(page);
  const numbered = await saveOne(page);
  assert.equal(numbered.name, "تقرير-report-numbered.pdf");
  assert.deepEqual((await readPdf(numbered.bytes)).pages.map((item) => item.text), ["Body 1", "Body 2 1", "Body 3 2", "Body 4 3", "Body 5 4", "Body 6 5"]);
  await openTool(page, "watermark-pdf", file("numbered.pdf", numbered.bytes));
  await submit(page);
  await alert(page).filter({ hasText: "Enter the words" }).waitFor();
  await page.getByRole("textbox", { name: "Watermark text" }).fill("مسودة 😀");
  await submit(page);
  await alert(page).filter({ hasText: "cannot write 😀" }).waitFor();
  await page.getByRole("textbox", { name: "Watermark text" }).fill("مسودة");
  await page.getByRole("textbox", { name: "Pages" }).fill("2-3");
  await finish(page);
  const { pages } = await readPdf((await saveOne(page)).bytes);
  assert.deepEqual(pages.map((item) => item.text.includes("مسودة")), [false, true, true, false, false, false]);
  assert.ok(pages[1].text.includes("Body 2"));
});

add("TOOL-details", async (page) => {
  await openTool(page, "pdf-metadata", report);
  assert.match(await page.getByRole("form").textContent(), new RegExp(`Author:${MARKER}`));
  await finish(page);
  const clean = await saveOne(page);
  assert.equal(clean.name, "تقرير-report-clean.pdf");
  const { info, pages } = await readPdf(clean.bytes);
  assert.equal(info.Author, undefined);
  assert.equal(info.Producer, undefined);
  assert.equal(pages.length, 6);
  await page.getByRole("radio", { name: /^Change the details/ }).check();
  assert.equal(await result(page).count(), 0, "a file made with other settings is not offered");
  await page.getByRole("textbox", { name: "Title" }).fill("تقرير");
  await page.getByRole("textbox", { name: "Author" }).fill("Sample");
  await finish(page);
  const edited = await readPdf((await saveOne(page)).bytes);
  assert.deepEqual([edited.info.Title, edited.info.Author], ["تقرير", "Sample"]);
});

add("TOOL-text-both-ways", async (page) => {
  const words = "Garden notes\nالحديقة مفتوحة كل يوم";
  await openTool(page, "text-to-pdf");
  await submit(page);
  await alert(page).filter({ hasText: "some text first" }).waitFor();
  await page.getByRole("textbox", { name: "Your text" }).fill(words);
  await page.getByRole("textbox", { name: "File name (optional)" }).fill("ملاحظات");
  await finish(page);
  const made = await saveOne(page);
  assert.equal(made.name, "ملاحظات.pdf");
  await openTool(page, "pdf-to-text", file("notes.pdf", made.bytes));
  await finish(page);
  const text = await saveOne(page);
  assert.equal(text.name, "notes.txt");
  assert.equal(text.bytes.toString("utf8").trim(), words);
  assert.equal((await page.getByRole("textbox", { name: "Text", exact: true }).inputValue()).trim(), words);
  await picker(page).setInputFiles(sample("fax"));
  await page.getByRole("form").waitFor();
  await submit(page);
  await alert(page).filter({ hasText: "no text in this PDF" }).waitFor();
});

add("TOOL-pages-per-sheet", async (page) => {
  await openTool(page, "pdf-n-up", report);
  await page.getByRole("radio", { name: "4 pages on each side" }).check();
  await finish(page);
  const four = await saveOne(page);
  assert.equal(four.name, "تقرير-report-4-per-side.pdf");
  const { pages } = await readPdf(four.bytes);
  assert.deepEqual(pages.map((item) => [item.text, item.size]), [["Body 1 Body 2 Body 3 Body 4", [595, 842]], ["Body 5 Body 6", [595, 842]]]);
  await page.getByRole("radio", { name: /^Booklet/ }).check();
  await page.getByRole("radio", { name: /^Right to left/ }).check();
  await finish(page);
  assert.match(await result(page).textContent(), /2 sheets of paper/);
  assert.equal((await readPdf((await saveOne(page)).bytes)).pages.length, 4);
});

add("TOOL-images-to-pdf", async (page) => {
  await openTool(page, "images-to-pdf");
  // A phone photo: stored sideways, with a turn and a place in its hidden details.
  const upright = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 600, height: 400 });
    const context = canvas.getContext("2d");
    context.fillStyle = "#0066ff"; context.fillRect(0, 0, 600, 400);
    context.fillStyle = "#ff0000"; context.fillRect(0, 300, 100, 100);
    return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
  });
  const tiff = Buffer.from([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]);
  const exif = Buffer.concat([Buffer.from("Exif\0\0"), tiff, Buffer.from(`GPS ${MARKER}`)]);
  const jpeg = Buffer.from(upright, "base64");
  const phone = Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1, (exif.length + 2) >> 8, (exif.length + 2) & 255]), exif, jpeg.subarray(2)]);
  const png = await photo(page, { width: 300, height: 200, type: "image/png", clear: true });
  await picker(page).setInputFiles([file("shape.png", png, "image/png"), file("صورة.jpg", phone, "image/jpeg"), file("notes.pdf", mixed.buffer)]);
  await alert(page).filter({ hasText: "1 file left out" }).waitFor();
  await page.getByRole("button", { name: "Move image 2 earlier" }).click();
  await page.getByRole("combobox", { name: "Margin" }).selectOption("0");
  await page.getByRole("combobox", { name: "Page size" }).selectOption("fit");
  await finish(page);
  const { name, bytes } = await saveOne(page);
  assert.equal(name, "images.pdf");
  assert.ok(!bytes.includes(MARKER), "hidden details are gone");
  assert.deepEqual((await readPdf(bytes)).pages.map((item) => item.size), [[192, 288], [144, 96]]);
  // Stored bottom left, shown top left once turned.
  const colors = await look(page, bytes, [[0.05, 0.05], [0.9, 0.9]]);
  near(colors[0], [255, 0, 0], "the photo is upright");
  near(colors[1], [0, 102, 255], "background");
  await openTool(page, "images-to-pdf");
  await picker(page).setInputFiles(file("broken.jpg", Buffer.from("not an image"), "image/jpeg"));
  await submit(page);
  await alert(page).filter({ hasText: "cannot open image 1" }).waitFor();
});

add("TOOL-compress", async (page) => {
  await openTool(page, "compress-pdf");
  const large = await photo(page, { width: 2400, height: 1800 });
  const clear = await photo(page, { width: 900, height: 700, type: "image/png", clear: true });
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont("Helvetica");
  const first = pdf.addPage([595, 842]);
  first.drawRectangle({ x: 0, y: 0, width: 595, height: 842, color: rgb(1, 1, 0) });
  first.drawImage(await pdf.embedPng(clear), { x: 0, y: 542, width: 595, height: 300 });
  first.drawImage(await pdf.embedJpg(large), { x: 0, y: 100, width: 595, height: 400 });
  first.drawText("Small print stays text", { x: 40, y: 40, size: 9, font });
  // Grey, and a kind that must be left alone.
  const grey = Buffer.alloc(400 * 400);
  for (let at = 0; at < grey.length; at += 1) grey[at] = (at % 400) / 2 + ((at * 7919) % 23);
  const raw = (extra, data) => pdf.context.register(pdf.context.flateStream(data, { Type: "XObject", Subtype: "Image", BitsPerComponent: 8, ...extra }));
  const second = pdf.addPage([400, 400]);
  second.node.setXObject(PDFName.of("Grey"), raw({ Width: 400, Height: 400, ColorSpace: "DeviceGray" }, grey));
  const cmyk = raw({ Width: 200, Height: 200, ColorSpace: "DeviceCMYK" }, Buffer.from(Array.from({ length: 160000 }, (_, at) => (at * 31) % 251)));
  second.node.setXObject(PDFName.of("Cmyk"), cmyk);
  second.node.set(PDFName.of("Contents"), pdf.context.register(pdf.context.flateStream("q 400 0 0 200 0 200 cm /Grey Do Q q 400 0 0 200 0 0 cm /Cmyk Do Q")));
  const source = Buffer.from(await pdf.save());
  await picker(page).setInputFiles(file("تقرير.pdf", source));
  await page.getByRole("form").waitFor();
  await finish(page);
  assert.match(await result(page).textContent(), /smaller/);
  assert.equal(await result(page).locator("img").count(), 2);
  const { name, bytes } = await saveOne(page);
  assert.equal(name, "تقرير-compressed.pdf");
  assert.ok(bytes.length < source.length * 0.5, `${source.length} to ${bytes.length}`);
  assert.equal((await readPdf(bytes)).pages[0].text, "Small print stays text");
  const points = [[0.1, 0.1], [0.9, 0.1], [0.1, 0.6], [0.9, 0.8]];
  const [before, after] = [await look(page, source, points), await look(page, bytes, points)];
  // Single points carry grain, so allow a little more than elsewhere.
  before.forEach((color, at) => assert.ok(color.every((value, i) => Math.abs(value - after[at][i]) <= 40), `point ${at}: ${color} became ${after[at]}`));
  near(after[1], [255, 255, 0], "transparent parts still show the page");
  const saved = await PDFDocument.load(bytes);
  assert.ok(saved.context.enumerateIndirectObjects().some(([, item]) => item instanceof PDFRawStream && item.dict.get(PDFName.of("ColorSpace")) === PDFName.of("DeviceCMYK")), "unusual pictures are kept");
  await openTool(page, "compress-pdf", report);
  await finish(page);
  assert.match(await result(page).textContent(), /already small.*keep your original/);
  assert.equal(await result(page).getByRole("button").count(), 0);
}, { alone: true });

add("TOOL-locked-files", async (page) => {
  for (const id of ["split-pdf", "compress-pdf", "pdf-metadata"]) {
    await openTool(page, id);
    await picker(page).setInputFiles(sample("password"));
    await alert(page).filter({ hasText: "has a password" }).waitFor();
    await picker(page).setInputFiles(sample("restricted"));
    await page.getByRole("form").waitFor();
    if (id === "split-pdf") await page.getByRole("radio", { name: "Page ranges" }).check().then(() => page.getByRole("textbox").fill("1"));
    await submit(page);
    await alert(page).filter({ hasText: "limits what can be changed" }).waitFor();
  }
});

const ONE_STEP = {
  "split-pdf": (page) => page.getByRole("radio", { name: "One PDF for each page" }).check(),
  "pdf-page-numbers": null,
  "watermark-pdf": (page) => page.getByRole("textbox", { name: "Watermark text" }).fill("Draft"),
  "pdf-metadata": null,
  "pdf-to-text": null,
  "pdf-n-up": null,
  "compress-pdf": null,
  "text-to-pdf": (page) => page.getByRole("textbox", { name: "Your text" }).fill(MARKER),
  "images-to-pdf": null,
};
for (const [id, setUp] of Object.entries(ONE_STEP)) {
  const files = async (page) => id === "text-to-pdf" ? null : id === "images-to-pdf" ? file(`${MARKER}.png`, await photo(page, { width: 80, height: 60, type: "image/png" }), "image/png")
    : file(`${MARKER}.pdf`, id === "compress-pdf" ? await makePhotoPdf(page) : report.buffer);
  add(`TOOL-private-offline-${id}`, async (page) => {
    const requests = [];
    page.on("request", (request) => requests.push([request.method(), request.url(), request.postData() ?? ""]));
    await openTool(page, id);
    const chosen = await files(page);
    if (chosen) await picker(page).setInputFiles(chosen);
    await page.getByRole("form").waitFor();
    // This tool fetches its fonts when typing starts, without holding up the page.
    const fonts = id === "text-to-pdf" ? page.waitForResponse(/NotoSansArabic/).then((response) => response.finished()) : null;
    await setUp?.(page);
    await fonts;
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    await page.context().setOffline(true);
    const before = requests.length;
    await finish(page);
    // Next.js fetches linked pages as they come into view. That is not part of the tool.
    const outside = requests.slice(before).filter(([, url]) => !/^(blob|data):/.test(url) && !/\.(js|mjs)(\?|$)|[?&]_rsc=/.test(url));
    assert.deepEqual(outside, [], "no connection is needed");
    if (await zipButton(page).count()) await saveZip(page); else await saveOne(page);
    for (const [method, url, body] of requests) {
      if (/^(blob|data):/.test(url)) continue;
      assert.ok(!`${url}${body}`.toLowerCase().includes(MARKER.toLowerCase()), url);
      if (new URL(url).origin === ORIGIN) assert.equal(method, "GET", url);
    }
    const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.title, window.location.href]));
    assert.ok(!stored.toLowerCase().includes(MARKER.toLowerCase()));
  });
  for (const [theme, viewport] of [["light", DESKTOP], ["dark", { width: 320, height: 700 }]]) {
    add(`TOOL-accessible-${theme}-${id}`, async (page, shot) => {
      await openTool(page, id);
      const issues = (await axe(page)).map((issue) => `start ${issue}`);
      const chosen = await files(page);
      if (chosen) await picker(page).setInputFiles(chosen);
      await page.getByRole("form").waitFor();
      await setUp?.(page);
      await finish(page);
      issues.push(...(await axe(page)).map((issue) => `done ${issue}`));
      assert.deepEqual(issues, []);
      assert.ok(await overflow(page) <= 0, "scrolls sideways");
      assert.match(await page.evaluate(() => document.activeElement?.id ?? ""), /result$/, "focus is on the result");
      await shot("done");
    }, { theme, viewport, touch: theme === "dark" });
  }
}
async function makePhotoPdf(page) {
  const pdf = await PDFDocument.create();
  pdf.addPage([595, 842]).drawImage(await pdf.embedJpg(await photo(page, { width: 1800, height: 1400 })), { x: 0, y: 300, width: 595, height: 460 });
  return Buffer.from(await pdf.save());
}
for (const [theme, viewport] of [["light", DESKTOP], ["dark", { width: 320, height: 700 }]]) {
  add(`HUB-accessible-${theme}`, async (page, shot) => {
    await openTool(page, "pdf-center");
    assert.deepEqual(await axe(page), []);
    assert.ok(await overflow(page) <= 0);
    await shot("hub");
  }, { theme, viewport, touch: theme === "dark" });
}

addMoreCases({
  add, open: openTool, picker, alert, submit, finish, result, save, saveOne, saveZip, readPdf, textPdf, photo, look, near, axe, overflow, file, sample, report, mixed, MARKER, ORIGIN, DESKTOP,
});

// ------------------------------------------------------------------ runner

// Firefox shows WebP files in a tab. Turned off so the file can be read.
const browser = await playwright[ENGINE].launch(ENGINE === "firefox" ? { firefoxUserPrefs: { "browser.download.viewableInternally.enabledTypes": "" } } : {});
const results = [];
const wanted = cases.filter((item) => (!ONLY || ONLY.test(item.id)) && (!item.engines || item.engines.includes(ENGINE)));

async function runCase({ id, body, viewport, touch, theme = "light" }) {
  const context = await browser.newContext({
    viewport, colorScheme: theme, reducedMotion: "reduce", acceptDownloads: true,
    hasTouch: Boolean(touch), ...(touch && ENGINE !== "firefox" ? { isMobile: true } : {}),
  });
  await context.addCookies([{ name: "theme", value: theme, url: ORIGIN }]);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const crashes = [];
  page.on("pageerror", (error) => crashes.push(error.message));
  const result = { id, browser: `${ENGINE} ${browser.version()}`, viewport, theme };
  const shot = (state) => page.screenshot({ path: join(OUTPUT, `${id}__${state}__${ENGINE}.png`), animations: "disabled", fullPage: true });
  const started = Date.now();
  try {
    result.measured = await body(page, shot);
    assert.deepEqual(crashes, [], "no uncaught errors");
    result.status = "PASS";
  } catch (error) {
    result.status = "FAIL";
    result.error = String(error.message ?? error).slice(0, 900);
    await shot("failure").catch(() => {});
  }
  result.seconds = Math.round((Date.now() - started) / 100) / 10;
  console.log(`${result.status} ${id} ${result.seconds}s${result.measured ? ` ${JSON.stringify(result.measured)}` : ""}${result.error ? `\n    ${result.error.replaceAll("\n", "\n    ")}` : ""}`);
  results.push(result);
  await context.close();
}

const queue = wanted.filter((item) => !item.alone);
await Promise.all(Array.from({ length: Number(process.env.QA_WORKERS ?? 4) }, async () => {
  while (queue.length) await runCase(queue.shift());
}));
// Timings are only meaningful without other cases running.
for (const item of wanted.filter((entry) => entry.alone)) await runCase(item);
await browser.close();
await writeFile(join(OUTPUT, `results-${ENGINE}.json`), JSON.stringify(results, null, 2));
const failed = results.filter((item) => item.status === "FAIL").length;
console.log(`${results.length - failed} of ${results.length} passed on ${ENGINE}.`);
process.exitCode = failed ? 1 : 0;
