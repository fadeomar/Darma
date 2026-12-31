/** Run with a local Darma server. QA_QR_DECODE=1 enables decoding via Python zxing-cpp and Pillow. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { load } from "cheerio";
import { AxeBuilder } from "@axe-core/playwright";
import JSZip from "jszip";
import * as playwright from "playwright";
import sharp from "sharp";
import { blockedByRobots, checkPage, parsePage } from "../seo/lib/page-rules.mjs";

const address = new URL("/tools/qr-code", process.env.QA_ORIGIN ?? "http://127.0.0.1:3100");
const decodeQR = process.env.QA_QR_DECODE === "1";
const widths = [320, 375, 390, 768, 1024, 1280, 1440];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const summary = (page, name) => page.locator("summary").filter({ hasText: name });
const work = (page) => page.locator("#tool-workspace");
const image = (page) => page.getByRole("img", { name: /^Generated .* QR code$/ });
const query = (page, name) => page.getByLabel(name, { exact: true });
const pngDownload = (page) => download(page, "Download PNG", "darma-qr-code.png");
const svgDownload = (page) => download(page, "Download SVG", "darma-qr-code.svg");

async function open(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.goto(address.href, { waitUntil: "load", timeout: 120000 });
  assert.equal(response.status(), 200);
  await page.waitForFunction(() => Object.keys(document.querySelector("#qr-purpose") ?? {}).some((key) => key.startsWith("__react")));
  return { page, errors };
}

async function download(page, name, filename) {
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, name).click()]);
  assert.equal(file.suggestedFilename(), filename);
  return readFile(await file.path());
}

async function decoded(file, expected, isVector = false) {
  if (!decodeQR) return;
  const raster = isVector ? await sharp(file, { density: 288 }).flatten({ background: "#fff" }).png().toBuffer() : file;
  const value = execFileSync(process.env.QA_PYTHON ?? "python3", ["-c", `
import io, sys, zxingcpp
from PIL import Image
source = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGBA')
background = Image.new('RGBA', source.size, 'white')
background.alpha_composite(source)
barcode = zxingcpp.read_barcode(background.convert('L'), formats=zxingcpp.BarcodeFormat.QRCode)
if not barcode:
    sys.exit('ZXing could not find a QR code')
sys.stdout.buffer.write(barcode.bytes)
`], { input: raster });
  assert.deepEqual(value, Buffer.from(expected), "The decoded QR must match the intended UTF-8 payload");
}

async function verifyPair(page, expected, size = 320) {
  await image(page).waitFor();
  const png = await pngDownload(page);
  const svg = await svgDownload(page);
  const metadata = await sharp(png).metadata();
  assert.equal(metadata.width, size);
  assert.equal(metadata.height, size);
  const xml = svg.toString();
  const dimensions = xml.match(/width="(\d+)" height="\1" viewBox="0 0 (\d+) \2"/);
  assert.ok(dimensions, "SVG should declare a square viewBox and size");
  assert.equal(Number(dimensions[1]) % Number(dimensions[2]), 0, "Each module should have an integer intrinsic width");
  assert.doesNotMatch(xml, /(?:href|script|foreignObject)/i);
  assert.equal(await page.evaluate((text) => new DOMParser().parseFromString(text, "image/svg+xml").documentElement.localName, xml), "svg");
  await decoded(png, expected);
  const vectorSize = Number(dimensions[1]);
  const offset = Math.floor((size - vectorSize) / 2);
  const svgPixels = await sharp(svg).flatten({ background: "#ffffff" }).raw().toBuffer();
  const pngPixels = await sharp(png)
    .extract({ left: offset, top: offset, width: vectorSize, height: vectorSize })
    .flatten({ background: "#ffffff" }).raw().toBuffer();
  assert.ok(pngPixels.equals(svgPixels), "PNG must preserve the SVG artwork pixel-for-pixel inside its centered square");
  await decoded(svg, expected, true);
  return { png, svg };
}

async function axe(page, label) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  const { violations } = await new AxeBuilder({ page }).include("#tool-workspace").withTags(tags).analyze();
  assert.deepEqual(violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) })), [], label);
}

const cases = [
  ["Website", null, { "Website URL": "https://example.com/qr?ref=qa%20test" }, "https://example.com/qr?ref=qa%20test"],
  ["WiFi", /WiFi access/, { "Network name": "مثال;Guest", Password: 'p:ass"word\\' }, 'WIFI:T:WPA;S:مثال\\;Guest;P:p\\:ass\\"word\\\\;;'],
  ["WhatsApp", /^WhatsApp Start/, { "WhatsApp phone": "+1 (202) 555-0147", "Message (optional)": "Hello & أهلاً" }, "https://wa.me/12025550147?text=Hello%20%26%20%D8%A3%D9%87%D9%84%D8%A7%D9%8B"],
  ["Contact", /^Contact card Save/, { "First name": "سارة", "Last name": "Example", Address: "Place, Unit 1\nExample; Street" }, "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Example;سارة;;;\r\nFN:سارة Example\r\nADR:;;Place\\, Unit 1\\nExample\\; Street;;;;\r\nEND:VCARD"],
  ["Email", "email", { "Email address": "a+b@example.com", "Subject (optional)": "Order & advice", "Body (optional)": "First\nSecond?" }, "mailto:a%2Bb@example.com?subject=Order%20%26%20advice&body=First%0D%0ASecond%3F"],
  ["Phone", "phone", { "Phone number": "+1 (202) 555-0147" }, "tel:+12025550147"],
  ["SMS", "sms", { "SMS phone number": "+1 (202) 555-0147", "Message (optional)": "meet: 50% & مرحبا" }, "SMSTO:+12025550147:meet: 50% & مرحبا"],
  ["Location", "location", { Latitude: "0", Longitude: "0", "Location label (optional)": "Example & test" }, "geo:0,0?q=0%2C0%20(Example%20%26%20test)"],
  ["Text", "text", { Text: "Private-QR-sentinel · أهلاً بالعالم\nSecond line ✨" }, "Private-QR-sentinel · أهلاً بالعالم\nSecond line ✨"],
  ["Calendar", "event", { "Event title": "Example; event", Start: "2030-09-15T10:00", "End (optional)": "2030-09-15T12:00", "Description (optional)": "First\nSecond" }, "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Example\\; event\r\nDTSTART:20300915T100000\r\nDTEND:20300915T120000\r\nDESCRIPTION:First\\nSecond\r\nEND:VEVENT\r\nEND:VCALENDAR"],
];

async function exerciseFormats(context) {
  const { page, errors } = await open(context);
  const transfers = [];
  page.on("request", (request) => transfers.push([request.url(), request.postData()]));
  await context.setOffline(true);
  try {
    for (const [label, type, fields, expected] of cases) {
      if (type instanceof RegExp) await button(page, type).click();
      if (typeof type === "string") await query(page, "More QR types").selectOption(type);
      for (const [label, value] of Object.entries(fields)) await query(page, label).fill(value);
      await verifyPair(page, expected);
      console.log(`✓ ${label} · offline PNG and SVG${decodeQR ? " decoded" : ""}`);
    }

    assert.ok(!transfers.some((record) => record.some((value) => /\/api\/generate-qr|Private-QR-sentinel|Example%20%26%20test/.test(value ?? ""))));
    assert.ok(!await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie, location.href]).includes("Private-QR-sentinel")));
    assert.deepEqual(errors, []);
  } finally {
    await context.setOffline(false);
    await page.close();
  }
}

async function exerciseGuidance(context) {
  // Text typed before React takes over must survive on slow connections.
  const early = await context.newPage();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await early.route(/\.js(?:\?|$)/, async (route) => { await gate; await route.continue(); });
  await early.goto(address.href, { waitUntil: "commit", timeout: 120000 });
  await query(early, "Website URL").fill("https://example.com/early");
  release();
  await image(early).waitFor({ timeout: 60000 });
  assert.equal(await query(early, "Website URL").inputValue(), "https://example.com/early");
  await early.close();

  const { page, errors } = await open(context);
  const field = query(page, "Website URL");
  await field.fill("example.com/menu");
  await field.press("Tab");
  const offer = button(page, "Use https://example.com/menu");
  assert.equal(await offer.evaluate((element) => element === document.activeElement), true, "Tab reaches the https suggestion");
  await page.keyboard.press("Enter");
  await image(page).waitFor();
  assert.equal(await field.inputValue(), "https://example.com/menu");
  await page.waitForFunction(() => document.activeElement?.name === "url");
  assert.equal(await offer.count(), 0);

  await button(page, /WiFi access/).click();
  await query(page, "Network name").fill("Example");
  await query(page, "Password").fill("short");
  await page.getByText(/WPA passwords have 8 to 63 characters/).first().waitFor();
  assert.equal(await query(page, "Password").getAttribute("type"), "password");
  await query(page, "Show password").check();
  assert.equal(await query(page, "Password").getAttribute("type"), "text");
  await axe(page, "WiFi form");

  await summary(page, /^Developer handoff/).click();
  const load = (form, options) => page.locator('input[type="file"]').setInputFiles({
    name: "project.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schema: "darma.qr-code", version: 1, form, options })),
  });
  await load({ type: "other" }, {});
  await page.getByText(/Import failed.*QR type/).waitFor();
  assert.equal(await query(page, "Network name").inputValue(), "Example", "A failed import must keep the current work");
  await load({ type: "url", url: "https://example.com" }, { foreground: "red" });
  await page.getByText(/values were not valid and were replaced: foreground color/).waitFor();
  assert.deepEqual(errors, []);
  console.log("✓ Early typing, https suggestion, WiFi password help and damaged project messages");
  await page.close();
}

/** A press that lasts, as a finger or mouse does. It must not lose its target when an error appears. */
async function press(page, name) {
  const target = button(page, name);
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(90);
  await page.mouse.up();
}

async function exerciseMobile(context) {
  const { page, errors } = await open(context);
  await page.setViewportSize({ width: 390, height: 844 });
  const field = query(page, "Website URL");
  const focused = () => page.waitForFunction(() => document.activeElement?.name === "url");
  const clearOfHeader = async (label) => {
    await page.waitForTimeout(700);
    const [top, header] = await field.evaluate((element) => [element.getBoundingClientRect().top, document.querySelector("header").getBoundingClientRect().bottom]);
    assert.ok(top >= header && top < 800, `${label}: field at ${top}px, header ends at ${header}px`);
  };

  await field.fill("bad");
  await press(page, "Review preview");
  await focused();
  await clearOfHeader("After an error");
  await field.fill("bad again");
  await press(page, "Reset");
  await focused();
  assert.equal(await field.inputValue(), "");
  assert.equal(await field.getAttribute("aria-invalid"), null, "Reset must not leave an error behind");
  await clearOfHeader("After Reset");
  await field.fill("bad");
  await page.locator("h1").click();
  await page.locator('[id$="-error"]').waitFor();

  for (const select of [/^Website or form/, /WiFi access/, /^WhatsApp Start/]) {
    await button(page, select).click();
    const sizes = await page.locator("[data-qr-form]").evaluate((form) => [...form.querySelectorAll("input:not([type=checkbox]), select, textarea")].map((element) => Number.parseFloat(getComputedStyle(element).fontSize)));
    assert.ok(sizes.every((size) => size >= 16), `Fields below 16px make iPhones zoom: ${sizes}`);
  }

  // An edit must block the previous artwork from being downloaded.
  await button(page, /^Website or form/).click();
  await field.fill("https://example.com/first");
  await image(page).waitFor();
  assert.equal(await field.evaluate((element) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(element, "https://example.com/second");
    element.dispatchEvent(new Event("input", { bubbles: true }));
    return [...document.querySelectorAll("button")].find((item) => item.textContent.includes("Download PNG")).disabled;
  }), true);
  await image(page).waitFor();
  await field.press("Enter");
  await page.waitForTimeout(900);
  for (const name of ["Download PNG", "Download SVG"]) {
    const box = await button(page, name).boundingBox();
    assert.ok(box.y > 0 && box.y + box.height <= 844, `${name} must be on screen after Enter, not at ${box.y}px`);
  }
  await verifyPair(page, "https://example.com/second");

  // The chosen type must be readable in the closed list.
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const clipped = await query(page, "More QR types").evaluate((select) => {
      const style = getComputedStyle(select);
      const context = document.createElement("canvas").getContext("2d");
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const room = select.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
      return [...select.options].map((option) => option.text).filter((text) => context.measureText(text).width > room);
    });
    assert.deepEqual(clipped, [], `Type names cut off at ${width}px`);
  }
  assert.deepEqual(errors, []);
  console.log("✓ Phone width · first press after an error, focus, sticky header, field size and immediate download");
  await page.close();
}

async function exerciseProject(context) {
  const { page, errors } = await open(context);
  const field = query(page, "Website URL");
  await field.fill("broken");
  await field.press("Enter");
  await page.waitForFunction(() => document.activeElement?.name === "url" && document.activeElement.getAttribute("aria-invalid") === "true");
  const errorId = (await field.getAttribute("aria-describedby")).split(" ").at(-1);
  assert.match(await page.locator(`[id="${errorId}"]`).innerText(), /full URL/);

  const example = "https://example.com";
  await button(page, /Simple website QR/).click();
  assert.equal(await field.inputValue(), example);
  await image(page).waitFor();
  await button(page, "Copy payload").click();
  if (context.browser().browserType().name() === "chromium") {
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), example);
    if (await button(page, "Copy QR image").count()) {
      await button(page, "Copy QR image").click();
      await page.getByText("QR image copied.").waitFor();
      assert.ok(await page.evaluate(async () => (await navigator.clipboard.read()).some((item) => item.types.includes("image/png"))));
    }
  }

  await button(page, "Advanced setup").click();
  await query(page, "Foreground hex value").fill("#123456");
  await query(page, "Background hex value").fill("#fedcba");
  const size = page.getByRole("slider", { name: /^Size/ });
  await size.press("Home");
  await size.press("ArrowRight");
  await summary(page, /^Advanced reliability$/).click();
  const quiet = page.getByRole("slider", { name: /^Quiet zone/ });
  await quiet.press("ArrowLeft");
  await quiet.press("ArrowLeft");
  await quiet.press("ArrowLeft");
  await quiet.press("ArrowLeft");
  assert.equal(await quiet.getAttribute("aria-valuetext"), "0 modules");
  await query(page, "Error correction").selectOption("H");
  await page.getByText("0 modules. Increase the quiet zone to at least four modules.").first().waitFor();
  await quiet.press("End");
  await query(page, "Transparent background").check();
  await page.getByText(/A transparent QR inherits/).first().waitFor();
  const { png, svg } = await verifyPair(page, example, 176);
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const firstDark = data.findIndex((value, index) => index % info.channels === 3 && value === 255) - 3;
  assert.deepEqual([...data.subarray(0, 4)], [0, 0, 0, 0]);
  assert.deepEqual([...data.subarray(firstDark, firstDark + 4)], [18, 52, 86, 255]);
  assert.match(svg.toString(), /fill="#123456"/);
  assert.doesNotMatch(svg.toString(), /<rect/);
  const viewBox = Number(svg.toString().match(/viewBox="0 0 (\d+)/)[1]);
  const pitch = Math.floor(176 / viewBox);
  const pixelOffset = Math.floor((176 - pitch * viewBox) / 2) + 12 * pitch;
  assert.equal(firstDark / 4, pixelOffset * 176 + pixelOffset, "PNG quiet zone must begin at the same module as SVG");

  await summary(page, /^Developer handoff/).click();
  const project = await download(page, "Project JSON", "darma-qr-project.json");
  assert.deepEqual(JSON.parse(project).options, { size: 176, margin: 12, foreground: "#123456", background: "#fedcba", errorCorrectionLevel: "H", transparentBackground: true });
  assert.match((await download(page, "HTML", "qr-code.html")).toString(), /src="darma-qr-code.svg"/);
  assert.match((await download(page, "CSS", "qr-code.css")).toString(), /width: min\(100%, 20rem\)/);
  assert.match((await download(page, "React", "qr-code-card.tsx")).toString(), /src="\/darma-qr-code.svg"/);
  assert.match((await download(page, "Audit report", "qr-production-report.md")).toString(), /https:\/\/example.com/);
  const zip = await JSZip.loadAsync(await download(page, "ZIP production pack", "darma-qr-code-production-pack.zip"));
  assert.deepEqual(Object.keys(zip.files).sort(), ["QrCodeCard.tsx", "embed.html", "production-report.md", "qr-code.css", "qr-code.png", "qr-code.svg", "qr-project.json"].sort());
  assert.deepEqual(await zip.file("qr-code.png").async("nodebuffer"), png);
  assert.deepEqual(await zip.file("qr-code.svg").async("nodebuffer"), svg);
  assert.match(await zip.file("embed.html").async("string"), /href="qr-code.css".*\n.*\n.*src="qr-code.svg"/);
  assert.deepEqual(JSON.parse(await zip.file("qr-project.json").async("string")).form, JSON.parse(project).form);

  await button(page, "Reset").click();
  assert.equal(await field.inputValue(), "");
  assert.equal(await button(page, "Download PNG").isDisabled(), true);
  const importFile = page.locator('input[type="file"]');
  await importFile.setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{") });
  await page.getByText(/Import failed.*not valid JSON/).waitFor();
  await importFile.setInputFiles({ name: "large.json", mimeType: "application/json", buffer: Buffer.alloc(1024 * 1024 + 1) });
  await page.getByText(/Import failed.*1 MB/).waitFor();
  await importFile.setInputFiles({ name: "project.json", mimeType: "application/json", buffer: project });
  await page.getByText(/Project imported/).waitFor();
  const restored = await verifyPair(page, example, 176);
  assert.deepEqual(restored, { png, svg });

  await query(page, "Transparent background").uncheck();
  await query(page, "Foreground hex value").fill("#ffffff");
  await query(page, "Background hex value").fill("#000000");
  await page.getByText(/Choose a darker foreground/).first().waitFor();
  await query(page, "Foreground hex value").fill("bad");
  assert.equal(await button(page, "Download SVG").isDisabled(), true);

  await button(page, "Reset").click();
  await query(page, "More QR types").selectOption("text");
  const text = query(page, "Text");
  await size.press("Home");
  await query(page, "Error correction").selectOption("H");
  await text.fill("x".repeat(1180));
  await page.getByText(/Increase the PNG size to at least/).first().waitFor();
  assert.equal(await button(page, "Download PNG").isDisabled(), true);
  await decoded(await svgDownload(page), "x".repeat(1180), true);

  await text.fill("x".repeat(2800));
  await query(page, "Error correction").selectOption("M");
  await page.getByText(/won’t fit with error correction M/).first().waitFor();
  await text.fill("x".repeat(1801));
  await query(page, "Error correction").selectOption("L");
  await size.press("End");
  await image(page).waitFor();
  await page.getByText(/pattern may be difficult to scan/).first().waitFor();
  await verifyPair(page, "x".repeat(1801), 1024);
  await text.fill("changed");
  await verifyPair(page, "changed", 1024);

  await summary(page, /^More use cases$/).click();
  await button(page, "Open guest WiFi QR").click();
  assert.equal(await query(page, "Security").inputValue(), "nopass");
  assert.equal(await query(page, "Password").isDisabled(), true);
  await verifyPair(page, "WIFI:T:nopass;S:Example Open Network;;", 1024);
  assert.deepEqual(errors, []);
  console.log("✓ Validation focus, clipboard, appearance, JSON/ZIP round-trip, capacity, presets and change safety");
  await page.close();
}

async function exerciseLayouts(context) {
  const { page, errors } = await open(context);
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 568 : 800 });
    await page.evaluate(() => scrollTo(0, 0));
    const input = query(page, "Website URL");
    const top = Math.round((await input.boundingBox()).y + await page.evaluate(() => scrollY));
    if (process.env.QA_SCREENSHOTS) await page.screenshot({ path: `${process.env.QA_SCREENSHOTS}/qr-entry-${width}.png` });
    assert.ok(top < 700, `URL field is at ${top}px at width ${width}px`);
    await input.fill("https://example.com/" + "a".repeat(190));
    await image(page).waitFor();
    await summary(page, /^Advanced output details$/).click();
    await summary(page, /^Appearance & advanced settings$/).click();
    await summary(page, /^Advanced reliability$/).click();
    await summary(page, /^Developer handoff/).click();
    const visible = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      workspace: document.querySelector("#tool-workspace").scrollWidth,
      workspaceClient: document.querySelector("#tool-workspace").clientWidth,
    }));
    assert.ok(visible.document <= visible.viewport + 1, `Horizontal document overflow at ${width}px`);
    assert.ok(visible.workspace <= visible.workspaceClient + 1, `Horizontal workspace overflow at ${width}px`);
    const previewBox = await image(page).boundingBox();
    assert.ok(Math.abs(previewBox.width - previewBox.height) < 1, `Square preview at ${width}px`);
    if (width === 320) {
      await axe(page, "Light with all advanced panels open");
      await button(page, "Switch to dark mode").click();
      await axe(page, "Dark with all advanced panels open");
      await button(page, "Switch to light mode").click();
    }
    if (process.env.QA_SCREENSHOTS) await work(page).screenshot({ path: `${process.env.QA_SCREENSHOTS}/qr-${width}.png` });
    await summary(page, /^Advanced output details$/).click();
    await summary(page, /^Advanced reliability$/).click();
    await summary(page, /^Appearance & advanced settings$/).click();
    await summary(page, /^Developer handoff/).click();
    console.log(`✓ ${width}px · no overflow, square preview · URL field at ${top}px`);
  }
  await page.setViewportSize({ width: 390, height: 568 });
  await page.emulateMedia({ forcedColors: "active" });
  const choice = button(page, /WiFi access/);
  await button(page, /^Website or form/).focus();
  await page.keyboard.press("Tab");
  assert.equal(await choice.evaluate((element) => element === document.activeElement), true, "Tab reaches the WiFi type button");
  const outline = await choice.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  assert.ok(outline.style !== "none" && Number.parseFloat(outline.width) >= 2, `Forced-colors focus indicator: ${JSON.stringify(outline)}`);
  await page.keyboard.press("Space");
  assert.equal(await choice.getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Tab");
  assert.equal(await button(page, /^WhatsApp Start/).evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press("Enter");
  assert.equal(await button(page, /^WhatsApp Start/).getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Tab");
  assert.equal(await button(page, /^Contact card Save/).evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press("Tab");
  assert.equal(await query(page, "More QR types").evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.textContent.includes("Appearance & advanced settings"));
  assert.equal(await summary(page, /^Appearance & advanced settings$/).evaluate((el) => getComputedStyle(el).outlineStyle), "solid");
  assert.deepEqual(errors, []);
  console.log("✓ Keyboard, forced colors and axe light/dark");
  await page.close();
}

async function exerciseSeo(context) {
  const path = address.pathname;
  const from = (path) => new URL(path, address.origin).href;
  const [response, robots, sitemap, catalog] = await Promise.all(
    [path, "/robots.txt", "/sitemap.xml", "/tools"].map((path) => context.request.get(from(path), { timeout: 120000 })),
  );
  assert.ok(robots.ok() && sitemap.ok() && catalog.ok());
  const html = await response.text();
  const $ = load(html);
  const page = parsePage(html);
  const origin = new URL((await robots.text()).match(/^Sitemap:\s*(\S+)/im)[1]).origin;
  assert.equal(blockedByRobots(await robots.text(), path), false);
  assert.deepEqual(checkPage({ path, status: response.status(), headers: response.headers(), page }, origin).errors, []);
  assert.match(page.titles[0], /QR Code Generator/);
  assert.equal($('meta[property="og:url"]').attr("content"), origin + path);
  assert.equal($('meta[property="og:description"]').attr("content"), page.description);
  assert.equal($('meta[name="twitter:description"]').attr("content"), page.description);
  assert.equal($('meta[name="twitter:image"]').attr("content"), page.ogImage);
  const structured = page.jsonLd.map((text) => JSON.parse(text));
  assert.ok(structured.some((data) => data["@type"] === "WebApplication" && data.url === origin + path));
  assert.ok(structured.some((data) => data["@type"] === "BreadcrumbList"));
  assert.ok(page.links.includes("/tools"));
  for (const related of ["favicon-app-icon-generator", "og-image-generator", "meta-tag-generator", "image-converter"]) {
    assert.ok(page.links.includes(`/tools/${related}`));
  }
  assert.ok(load(await catalog.text())(`a[href="${path}"]`).length, "Tools catalog should link to the QR builder");
  const sitemapXml = load(await sitemap.text(), { xml: true });
  const lastModified = JSON.parse(await readFile(new URL("../../src/features/tools/seo/toolLastModified.json", import.meta.url), "utf8"));
  const entry = sitemapXml("url").filter((_, node) => sitemapXml(node).find("loc").text() === origin + path);
  assert.equal(entry.length, 1);
  assert.equal(entry.find("lastmod").text().slice(0, 10), lastModified["qr-code"]);
  const social = await context.request.get(from(new URL(page.ogImage).pathname));
  assert.ok(social.ok() && /^image\//.test(social.headers()["content-type"]));
  console.log("✓ QR SEO · metadata, social image, JSON-LD, related links, robots and sitemap lastmod");
}

if (!decodeQR) console.log("QR decoding skipped. Install Python zxing-cpp and Pillow, then set QA_QR_DECODE=1.");
for (const engine of (process.env.QA_BROWSERS ?? "chromium").split(",")) {
  const browser = await playwright[engine].launch({ executablePath: engine === "chromium" ? process.env.QA_CHROMIUM : undefined });
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", acceptDownloads: true,
      permissions: engine === "chromium" ? ["clipboard-read", "clipboard-write"] : [],
    });
    const selected = (process.env.QA_CASE ?? "formats,guidance,mobile,project,layouts,seo").split(",");
    const checks = { formats: exerciseFormats, guidance: exerciseGuidance, mobile: exerciseMobile, project: exerciseProject, layouts: exerciseLayouts, seo: exerciseSeo };
    for (const name of selected) {
      assert.ok(checks[name], `Unknown QR QA case: ${name}`);
      try {
        await checks[name](context);
      } catch (error) {
        console.error(`FAIL ${engine} ${name}`, error);
        process.exitCode = 1;
      }
    }
  } finally {
    await browser.close();
  }
}
