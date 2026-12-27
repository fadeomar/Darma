// Browser regression suite for PDF Studio. See scripts/qa/README.md.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { degrees, PDFDocument, StandardFonts } from "pdf-lib";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import * as playwright from "playwright";

const ORIGIN = new URL(process.env.QA_ORIGIN ?? "http://127.0.0.1:3100").origin;
const ENGINE = process.env.QA_BROWSER ?? "chromium";
const PHASE = process.env.QA_PHASE ?? "after";
const OUTPUT = resolve(process.env.QA_OUTPUT ?? join(tmpdir(), "darma-pdf-studio"));
const ONLY = process.env.QA_CASE && new RegExp(process.env.QA_CASE);
const TOOL = "/tools/pdf-page-organizer";
const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 390, height: 844 };
const VIEWPORTS = [[320, 568], [375, 667], [390, 844], [430, 932], [844, 390], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080]];

await mkdir(OUTPUT, { recursive: true });

// ---------------------------------------------------------------- fixtures

async function makePdf(pages) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const { label, size = [420, 540], rotate = 0 } of pages) {
    const page = pdf.addPage(size);
    page.drawText(label, { x: 30, y: size[1] - 60, size: 20, font });
    page.setRotation(degrees(rotate));
  }
  return pdf;
}
const file = (name, bytes) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(bytes) });
const alpha = file("alpha.pdf", await (await makePdf([
  { label: "Alpha one" }, { label: "Alpha two", size: [600, 300] }, { label: "Alpha three", size: [400, 600], rotate: 90 },
])).save());
const beta = file("beta.pdf", await (await makePdf([{ label: "Beta one" }, { label: "Beta two" }])).save());
const single = file("single.pdf", await (await makePdf([{ label: "Single page" }])).save());

async function readPdf(bytes) {
  const lib = await PDFDocument.load(bytes);
  const pdf = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, verbosity: 0 }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    const { items } = await page.getTextContent();
    const { width, height } = lib.getPage(number - 1).getSize();
    const { fnArray } = await page.getOperatorList();
    pages.push({ text: items.map((item) => item.str).join(" ").replace(/\s+/g, " ").trim(), rotate: page.rotate, width, height, images: fnArray.filter((code) => code === OPS.paintImageXObject).length });
  }
  await pdf.loadingTask.destroy();
  return pages;
}

// ----------------------------------------------------------------- helpers

const leaveDialog = (page) => page.getByRole("dialog", { name: "Leave without downloading?" });
const prepared = (page) => page.getByRole("dialog", { name: "PDF prepared" });
const editor = (page) => page.getByRole("dialog", { name: "Page editor" });
const downloadAll = (page) => page.locator("footer").getByRole("button", { name: /^Download/ });
const exportSelected = (page) => page.getByRole("button", { name: /^Export selected/ });
const tool = (page, id) => page.locator(`[data-tool="${id}"]`);
const textBox = (page) => page.getByRole("textbox", { name: "Text" });
const marks = (page) => page.locator("[data-mark-id]");
const card = (page, position) => page.locator("ol > li").filter({ has: page.getByRole("button", { name: `Preview output page ${position}`, exact: true }) }).locator("button[aria-pressed]");
const inEditor = (page, name) => editor(page).getByRole("button", { name, exact: true });
const chooseFiles = (page) => page.getByRole("button", { name: "Choose PDF files" });
const taskCard = (page, id) => page.locator(`[data-pdf-task="${id}"]`);
const taskHelp = (page) => page.getByRole("group", { name: "Task help" });
const back = (page) => page.evaluate(() => { window.history.back(); });
const settle = (page, ms = 250) => page.waitForTimeout(ms);

async function open(page, files, { from = "/tools" } = {}) {
  if (from) await page.goto(ORIGIN + from, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.goto(ORIGIN + TOOL, { waitUntil: "load", timeout: 120000 });
  await chooseFiles(page).waitFor();
  // Clicks before hydration do nothing.
  await page.waitForFunction(() => {
    const input = document.querySelector('input[type="file"][accept*="pdf"]');
    return input && Object.keys(input).some((key) => key.startsWith("__react"));
  }, undefined, { timeout: 60000 });
  // Handlers attach just before effects run, faster than a person could act.
  await settle(page, 500);
  if (files === "samples") await page.getByRole("button", { name: "Try sample PDFs" }).click();
  else if (files) await page.locator('input[type="file"][accept*="pdf"]').setInputFiles(files);
  if (files) await page.getByRole("heading", { name: "Pages", exact: true }).waitFor({ timeout: 20000 });
}

async function openEditor(page, position = 1) {
  await page.getByRole("button", { name: `Preview output page ${position}`, exact: true }).click();
  await page.getByRole("button", { name: "Edit page" }).click();
  await editor(page).waitFor();
  await page.locator("[data-mark-layer]").waitFor({ timeout: 30000 });
}

/** Clicks the page at a fraction of its size. */
async function clickPage(page, x, y) {
  const box = await page.locator("[data-mark-layer]").boundingBox();
  await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
}

async function startText(page, x = 0.15, y = 0.4) {
  await tool(page, "text").click();
  await page.waitForFunction(() => !/Loading text fonts/.test(document.querySelector('dialog[open]')?.textContent ?? ""), undefined, { timeout: 30000 });
  const phone = await page.getByRole("button", { name: "Add here" }).isVisible();
  if (phone) {
    const box = await page.locator("[data-mark-layer]").boundingBox();
    await (page.context()._qaTouch ? page.touchscreen.tap(box.x + box.width * x, box.y + box.height * y) : clickPage(page, x, y));
  } else await clickPage(page, x, y);
  await textBox(page).waitFor();
}

async function addText(page, text, x, y) {
  await startText(page, x, y);
  await textBox(page).fill(text);
  await page.getByRole("button", { name: "Apply text" }).click();
  await tool(page, "select").click();
}

async function dragHighlight(page, from, to) {
  await tool(page, "highlight").click();
  const box = await page.locator("[data-mark-layer]").boundingBox();
  await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 6 });
  await page.mouse.up();
}

async function drawSignature(page) {
  await tool(page, "signature").click();
  const pad = page.getByRole("img", { name: /Signature drawing area/ });
  const box = await pad.boundingBox();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.6);
  await page.mouse.down();
  for (const [x, y] of [[0.35, 0.2], [0.45, 0.8], [0.6, 0.3], [0.8, 0.6]]) await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 4 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Choose position" }).click();
}

async function save(page, trigger) {
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), trigger()]);
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}

/** Everything a person would notice changing in the editor. */
const editorState = (page) => page.evaluate(() => {
  const root = document.querySelector('section[aria-label="Page editor"]');
  if (!root) return null;
  const stage = root.querySelector('[aria-label="Scrollable PDF page"]');
  const text = root.querySelector("textarea");
  const undo = root.querySelector('[aria-label="Undo"]');
  const redo = root.querySelector('[aria-label="Redo"]');
  return {
    page: root.querySelector('[aria-label="Pages"] p')?.textContent,
    tool: root.querySelector('[data-tool][aria-pressed="true"]')?.getAttribute("data-tool"),
    zoom: root.querySelector('[aria-label="Zoom"] span')?.textContent,
    fit: [...root.querySelectorAll('[aria-label="Zoom"] [aria-pressed="true"]')].map((node) => node.textContent),
    scroll: [Math.round(stage.scrollLeft), Math.round(stage.scrollTop)],
    selected: root.querySelector('[data-mark-id][aria-pressed="true"]')?.getAttribute("data-mark-id") ?? null,
    marks: [...root.querySelectorAll("[data-mark-id]")].map((node) => [node.getAttribute("data-mark-id"), node.getAttribute("style")]),
    text: text ? [text.value, text.selectionStart, text.selectionEnd] : null,
    size: root.querySelector("select")?.value ?? null,
    undo: undo.getAttribute("aria-disabled"),
    redo: redo.getAttribute("aria-disabled"),
    focus: document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName,
  };
});

const pageOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function axe(page, include) {
  let builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  return violations.map((item) => `${item.id}: ${item.nodes.slice(0, 3).map((node) => node.target.join(" ")).join(" | ")}`);
}

// ------------------------------------------------------------------- cases

const cases = [];
const add = (id, run, options = {}) => cases.push({ id, run, viewport: DESKTOP, ...options });

for (const [name, options] of [["desktop", {}], ["phone", { viewport: PHONE, touch: true }]]) {
  add(`PDF-001-back-keep-${name}`, async (page, shot) => {
    await open(page, "samples");
    await openEditor(page, 2);
    await addText(page, "Applied note", 0.15, 0.55);
    // A custom zoom and a scrolled canvas are part of the context.
    for (let i = 0; i < 3; i += 1) await inEditor(page, "Zoom in").click();
    await startText(page, 0.3, 0.45);
    await textBox(page).fill("Still typing");
    await textBox(page).evaluate((node) => { node.setSelectionRange(3, 5); });
    await editor(page).locator('[aria-label="Scrollable PDF page"]').evaluate((node) => { node.scrollTop += 30; });
    await settle(page, 400);
    const before = await editorState(page);
    assert.equal(before.marks.length, 2);
    const length = await page.evaluate(() => window.history.length);
    for (let cycle = 0; cycle < 3; cycle += 1) {
      await back(page);
      await leaveDialog(page).waitFor();
      if (!cycle) await shot("back-over-editor");
      assert.equal(await page.locator("dialog[open]").count(), 2, "the warning opens over the editor, once");
      await page.getByRole("button", { name: "Keep editing" }).click();
      await leaveDialog(page).waitFor({ state: "hidden" });
      await settle(page);
      assert.deepEqual(await editorState(page), before, `cycle ${cycle + 1}`);
    }
    assert.equal(await page.evaluate(() => window.history.length), length, "history does not grow");
    await page.getByRole("button", { name: "Apply text" }).click();
    await inEditor(page, "Undo").click();
    assert.equal(await marks(page).count(), 1, "undo history survived");
    await inEditor(page, "Redo").click();
    assert.equal(await marks(page).count(), 2);
    assert.equal(page._qaNative.length, 0);
  }, options);
}

add("PDF-001-escape-cycles", async (page) => {
  await open(page, "samples");
  await openEditor(page);
  await addText(page, "Note", 0.15, 0.55);
  for (let cycle = 0; cycle < 4; cycle += 1) {
    await back(page);
    await leaveDialog(page).waitFor();
    // Escape is not a user activation, so browsers may skip the cancel event.
    await page.keyboard.press("Escape");
    await leaveDialog(page).waitFor({ state: "hidden" });
    await settle(page);
    assert.equal(await editor(page).isVisible(), true, `editor stays open, cycle ${cycle + 1}`);
  }
  assert.equal(new URL(page.url()).pathname, TOOL);
});

add("PDF-001-signature-pending", async (page) => {
  await open(page, single);
  await openEditor(page);
  await drawSignature(page);
  await back(page);
  await leaveDialog(page).waitFor();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await clickPage(page, 0.5, 0.6);
  assert.equal(await marks(page).count(), 1, "the chosen signature can still be placed");
});

add("PDF-001-preview", async (page) => {
  await open(page, "samples");
  // From the keyboard: Safari does not focus buttons or links on a click.
  await page.getByRole("button", { name: "Preview output page 2", exact: true }).press("Enter");
  await back(page);
  await leaveDialog(page).waitFor();
  await page.getByRole("button", { name: "Keep editing" }).click();
  assert.equal(await page.getByRole("dialog", { name: "Full-page preview" }).isVisible(), true);
  await page.getByRole("button", { name: "Close preview" }).click();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.equal(await page.getByRole("button", { name: "Preview output page 2", exact: true }).evaluate((node) => node === document.activeElement), true, "focus returns");
}, { viewport: PHONE, touch: true });

add("PDF-002-discard-back", async (page) => {
  await open(page, "samples");
  await openEditor(page);
  await addText(page, "Lost on purpose", 0.15, 0.55);
  await back(page);
  await leaveDialog(page).waitFor();
  await page.getByRole("button", { name: "Discard changes and leave" }).click();
  await page.waitForURL(`${ORIGIN}/tools`, { timeout: 30000 });
  assert.deepEqual(page._qaNative, [], "no second confirmation");
  assert.equal(await page.evaluate(() => document.body.style.overflow), "");
});

add("PDF-002-direct-visit", async (page) => {
  await open(page, "samples", { from: null });
  await back(page);
  await leaveDialog(page).waitFor();
  await page.getByRole("button", { name: "Discard changes and leave" }).click();
  await page.waitForFunction((path) => window.location.pathname !== path, TOOL, { timeout: 30000 });
  assert.deepEqual(page._qaNative, []);
});

add("PDF-002-links", async (page) => {
  await open(page, "samples");
  const header = page.locator("header").first();
  const targets = [
    ["logo", header.locator('a[href="/"]').first(), "/"],
    ["tools", header.locator('a[href="/tools"]').first(), "/tools"],
    ["games", header.locator('a[href="/games"]').first(), "/games"],
  ];
  for (const [name, link] of targets) {
    await link.click();
    await leaveDialog(page).waitFor();
    await page.keyboard.press("Escape");
    await leaveDialog(page).waitFor({ state: "hidden" });
    // Again from the keyboard: Safari does not focus links on a click.
    await link.press("Enter");
    await leaveDialog(page).waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 1, name);
    await page.keyboard.press("Escape");
    await leaveDialog(page).waitFor({ state: "hidden" });
    assert.equal(new URL(page.url()).pathname, TOOL, name);
    assert.equal(await link.evaluate((node) => node === document.activeElement), true, `${name}: focus returns to the link`);
  }
  await targets[2][1].focus();
  await page.keyboard.press("Enter");
  await leaveDialog(page).waitFor();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await page.keyboard.press("Control+k");
  await page.getByRole("searchbox", { name: "Search Darma" }).fill("contrast checker");
  await page.keyboard.press("Enter");
  await leaveDialog(page).waitFor();
  await page.getByRole("button", { name: "Discard changes and leave" }).click();
  await page.waitForURL("**/tools/contrast-checker", { timeout: 60000 });
  assert.deepEqual(page._qaNative, []);
}, { viewport: { width: 1440, height: 900 } });

add("PDF-002-in-page-link", async (page) => {
  await open(page, "samples");
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "#qa-anchor";
    link.id = "qa-anchor";
    link.textContent = "In-page link";
    document.querySelector("main").prepend(link);
  });
  await page.locator("#qa-anchor").click();
  await settle(page, 400);
  assert.equal(await leaveDialog(page).isVisible(), false, "a jump within the page is not leaving");
});

add("PDF-002-reload", async (page) => {
  await open(page, single);
  await openEditor(page);
  await startText(page);
  await textBox(page).fill("Pending on reload");
  const before = await editorState(page);
  await page.evaluate(() => { window.location.reload(); });
  await page.waitForFunction(() => true);
  await settle(page, 800);
  assert.deepEqual(page._qaNative, ["beforeunload"]);
  assert.deepEqual(await editorState(page), before);
});

add("PDF-002-clean", async (page) => {
  await open(page, single);
  assert.equal(await page.getByText("Changes not downloaded").isVisible(), false);
  await openEditor(page);
  await startText(page);
  await page.getByRole("button", { name: "Cancel changes" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await back(page);
  await page.waitForURL(`${ORIGIN}/tools`, { timeout: 30000 });
  await page.goForward();
  await chooseFiles(page).waitFor();
  assert.deepEqual(page._qaNative, [], "no warning without changes");
});

add("PDF-002-dirty-rules", async (page) => {
  const note = page.getByText("Changes not downloaded");
  await open(page, alpha);
  assert.equal(await note.isVisible(), false, "one untouched file");
  await card(page, 1).click();
  const act = (name) => page.getByRole("button", { name, exact: true });
  for (const name of ["Move page later", "Rotate left", "Duplicate", "Remove"]) {
    await act(name).click();
    assert.equal(await note.isVisible(), true, name);
    await act("Undo").click();
    assert.equal(await note.isVisible(), false, `${name}, undone`);
    if (name === "Duplicate" || name === "Remove") {
      if (await act("Clear selection").isVisible()) await act("Clear selection").click();
      await card(page, 1).click();
    }
  }
  await act("Rotate right").click();
  await save(page, () => exportSelected(page).click());
  assert.equal(await note.isVisible(), true, "a partial export is not a full download");
  await save(page, () => downloadAll(page).click());
  await note.waitFor({ state: "hidden" });
  await act("Rotate right").click();
  assert.equal(await note.isVisible(), true, "a change after the download");
});

add("PDF-003-download-draft", async (page, shot) => {
  await open(page, "samples");
  await openEditor(page);
  await addText(page, "Applied words", 0.1, 0.5);
  await startText(page, 0.1, 0.65);
  await textBox(page).fill("Draft words");
  const before = await editorState(page);
  let downloads = 0;
  page.on("download", () => { downloads += 1; });
  await page.getByRole("button", { name: "Done" }).focus();
  await textBox(page).focus();
  await back(page);
  await leaveDialog(page).waitFor();
  const button = leaveDialog(page).getByRole("button", { name: /^Download/ });
  const { bytes } = await save(page, () => button.dblclick());
  await prepared(page).waitFor();
  await shot("prepared");
  await settle(page, 600);
  assert.equal(downloads, 1, "a double click prepares one file");
  assert.equal(await prepared(page).evaluate((node) => node.contains(document.activeElement)), true, "focus stays in the dialog");
  const pages = await readPdf(bytes);
  assert.equal(pages.length, 4);
  assert.match(pages[0].text, /Applied words/);
  assert.match(pages[0].text, /Draft words/);
  await page.getByRole("button", { name: "Keep editing" }).click();
  await settle(page);
  assert.deepEqual({ ...(await editorState(page)), focus: "" }, { ...before, focus: "" }, "the draft is still a draft");
  await textBox(page).fill("Draft words changed");
  await back(page);
  await leaveDialog(page).waitFor();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await textBox(page).fill("Draft words");
  await save(page, async () => {
    await back(page);
    await leaveDialog(page).getByRole("button", { name: /^Download/ }).click();
  });
  await page.getByRole("button", { name: "Leave page" }).click();
  await page.waitForURL(`${ORIGIN}/tools`, { timeout: 30000 });
  assert.deepEqual(page._qaNative, []);
});

add("PDF-003-export-failure", async (page) => {
  await open(page, "samples");
  await openEditor(page);
  await addText(page, "Keep me", 0.1, 0.5);
  await page.evaluate(() => {
    const original = URL.createObjectURL;
    URL.createObjectURL = () => { URL.createObjectURL = original; throw new Error("QA failure"); };
  });
  await back(page);
  await leaveDialog(page).getByRole("button", { name: /^Download/ }).click();
  await leaveDialog(page).getByRole("alert").waitFor();
  assert.equal(new URL(page.url()).pathname, TOOL);
  const { bytes } = await save(page, () => leaveDialog(page).getByRole("button", { name: /^Download/ }).click());
  assert.match((await readPdf(bytes))[0].text, /Keep me/);
  await page.getByRole("button", { name: "Keep editing" }).click();
  assert.equal(await marks(page).count(), 1);
});

add("PDF-003-stale-import-error", async (page) => {
  await open(page, [alpha, beta, file("broken.pdf", "not a pdf")]);
  await page.getByText(/broken\.pdf: could not open/).waitFor();
  await back(page);
  await leaveDialog(page).waitFor();
  assert.equal(await leaveDialog(page).getByRole("alert").count(), 0, "an old import error is not a download error");
});

add("PDF-004-export", async (page) => {
  await open(page, [alpha, beta]);
  const act = (name) => page.getByRole("button", { name, exact: true });
  await openEditor(page, 1);
  await addText(page, "Paid مدفوع 2026", 0.1, 0.4);
  await dragHighlight(page, [0.1, 0.2], [0.5, 0.26]);
  await drawSignature(page);
  await clickPage(page, 0.6, 0.8);
  await page.getByRole("button", { name: "Done" }).click();
  await card(page, 1).click();
  await act("Rotate right").click();
  await act("Duplicate").click();
  await act("Rotate right").click();
  // Now: Alpha one (90), its copy (180), Alpha two, Alpha three, Beta one, Beta two.
  await act("Clear selection").click();
  await card(page, 6).click();
  await act("Move page earlier").click();
  await act("Clear selection").click();
  await card(page, 5).click();
  await card(page, 2).click();
  assert.match(await exportSelected(page).textContent(), /2/, "the button shows how many pages it exports");
  const selected = await save(page, () => exportSelected(page).click());
  assert.equal(selected.name, "selected-pages.pdf");
  const part = await readPdf(selected.bytes);
  assert.deepEqual(part.map((item) => [item.rotate, item.width, item.height]), [[180, 420, 540], [0, 420, 540]]);
  assert.match(part[0].text, /Alpha one/);
  assert.match(part[0].text, /Paid/);
  assert.match(part[0].text, /مدفوع/);
  assert.equal(part[0].images, 1, "signature picture");
  assert.match(part[1].text, /^Beta two$/);
  assert.equal(await page.locator('section[aria-label="PDF Studio workspace"] ol > li').count(), 6, "the workspace keeps every page");
  assert.equal(await page.getByText("Changes not downloaded").isVisible(), true);
  const full = await save(page, () => downloadAll(page).click());
  const all = await readPdf(full.bytes);
  assert.deepEqual(all.map((item) => item.text.match(/(Alpha|Beta) \w+/)[0]), ["Alpha one", "Alpha one", "Alpha two", "Alpha three", "Beta two", "Beta one"]);
  assert.deepEqual(all.map((item) => item.rotate), [90, 180, 0, 90, 0, 0]);
  assert.deepEqual(all.map((item) => [item.width, item.height]), [[420, 540], [420, 540], [600, 300], [400, 600], [420, 540], [420, 540]]);
  assert.deepEqual(all.map((item) => item.images), [1, 1, 0, 0, 0, 0]);
});

add("PDF-004-visual", async (page) => {
  await open(page, single);
  await openEditor(page);
  await addText(page, "Approved مدفوع", 0.1, 0.4);
  await dragHighlight(page, [0.1, 0.05], [0.5, 0.15]);
  await drawSignature(page);
  await clickPage(page, 0.6, 0.8);
  await page.getByRole("button", { name: "Done" }).click();
  await card(page, 1).click();
  await page.getByRole("button", { name: "Rotate right" }).click();
  // The sticky export bar can overlap the preview; it is not part of the comparison.
  await page.addStyleTag({ content: "footer { display: none !important; }" });
  const download = () => page.locator("footer button", { hasText: "Download all pages" }).evaluate((node) => { node.click(); });
  // The marks shown over the page, against the same page read back from the file.
  const picture = async () => {
    const view = page.locator('[aria-label="Page preview"] [aria-label="Scrollable PDF page"] > div');
    await view.locator("canvas:not(.invisible)").waitFor();
    await settle(page, 500);
    return (await view.screenshot()).toString("base64");
  };
  const shown = await picture();
  await writeFile(join(OUTPUT, `visual-shown-${ENGINE}.png`), Buffer.from(shown, "base64"));
  const { bytes } = await save(page, download);
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles(file("again.pdf", bytes));
  await page.getByRole("button", { name: "Preview output page 2", exact: true }).click();
  const exported = await picture();
  await writeFile(join(OUTPUT, `visual-exported-${ENGINE}.png`), Buffer.from(exported, "base64"));
  const different = await page.evaluate(async ([a, b]) => {
    const read = async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      // A small size ignores anti-aliasing differences and keeps layout ones.
      canvas.width = 150;
      canvas.height = 120;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0, 150, 120);
      return ctx.getImageData(0, 0, 150, 120).data;
    };
    const [one, two] = [await read(a), await read(b)];
    let count = 0;
    let ink = 0;
    for (let at = 0; at < one.length; at += 4) {
      const gap = Math.max(...[0, 1, 2].map((c) => Math.abs(one[at + c] - two[at + c])));
      if (gap > 70) count += 1;
      if (Math.min(one[at], one[at + 1], one[at + 2]) < 200) ink += 1;
    }
    return { share: count / (one.length / 4), ink };
  }, [shown, exported]);
  assert.ok(different.ink > 300, `the picture has content (${different.ink})`);
  assert.ok(different.share < 0.005, `export matches the preview (${different.share})`);
}, { viewport: { width: 1440, height: 900 } });

add("PDF-005-phone-sheet", async (page, shot) => {
  await open(page, "samples");
  await openEditor(page);
  for (const fit of ["Fit width", "Fit page"]) {
    await inEditor(page, fit).click();
    await settle(page);
    const zoom = await page.locator("[data-mark-layer]").evaluate((node) => node.offsetWidth);
    await startText(page, 0.15, 0.7);
    await textBox(page).fill("Phone note");
    await settle(page, 400);
    await shot(`text-sheet-${fit.replace(" ", "-").toLowerCase()}`);
    const during = await page.evaluate(() => {
      const root = document.querySelector('section[aria-label="Page editor"]');
      const stage = root.querySelector('[aria-label="Scrollable PDF page"]').getBoundingClientRect();
      const mark = root.querySelector('[data-mark-id][aria-pressed="true"]').getBoundingClientRect();
      const apply = [...root.querySelectorAll("button")].find((node) => node.textContent === "Apply text").getBoundingClientRect();
      return {
        zoom: root.querySelector("[data-mark-layer]").offsetWidth,
        stage: Math.round(stage.height),
        markVisible: mark.top >= stage.top && mark.bottom <= stage.bottom,
        applyVisible: apply.top >= 0 && apply.bottom <= window.innerHeight,
      };
    });
    assert.equal(during.zoom, zoom, `${fit}: the sheet does not change the zoom`);
    assert.ok(during.markVisible, `${fit}: the text is visible above the sheet`);
    assert.ok(during.applyVisible, `${fit}: Apply is visible`);
    assert.ok(during.stage >= 180, `${fit}: page area is ${during.stage}px`);
    await page.getByRole("button", { name: "Cancel changes" }).click();
    await settle(page);
    assert.equal(await page.locator("[data-mark-layer]").evaluate((node) => node.offsetWidth), zoom);
  }
  assert.equal(await pageOverflow(page), 0);
}, { viewport: { width: 375, height: 667 }, touch: true });

add("PDF-006-handles", async (page, shot) => {
  await open(page, "samples");
  await openEditor(page);
  await addText(page, "Hi", 0.4, 0.5);
  for (let i = 0; i < 4; i += 1) await inEditor(page, "Zoom out").click();
  await settle(page);
  await marks(page).first().click({ force: true });
  await settle(page, 400);
  await shot("small-text-selected");
  const measure = () => page.evaluate(() => {
    const mark = document.querySelector('[data-mark-id][aria-pressed="true"]');
    const box = mark.getBoundingClientRect();
    const handles = [...mark.querySelectorAll("[data-handle]")].map((node) => ({ hit: node.getBoundingClientRect().toJSON(), dot: node.firstElementChild.getBoundingClientRect().toJSON() }));
    const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const centre = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return {
      box: [Math.round(box.width), Math.round(box.height)],
      hit: Math.min(...handles.map((item) => Math.min(item.hit.width, item.hit.height))),
      covered: handles.reduce((sum, item) => sum + overlap(item.dot, box), 0) / (box.width * box.height),
      clash: Math.max(0, ...handles.flatMap((a, i) => handles.slice(i + 1).map((b) => overlap(a.hit, b.hit)))),
      centreIsMark: mark.contains(centre) && !centre.closest("[data-handle]"),
    };
  });
  const text = await measure();
  assert.ok(text.hit >= 24, `hit area ${text.hit}px`);
  assert.ok(text.covered < 0.15, `handles cover ${Math.round(text.covered * 100)}% of a ${text.box} mark`);
  assert.equal(text.clash, 0, "hit areas do not overlap");
  assert.ok(text.centreIsMark, "the middle still drags the mark");
  await inEditor(page, "Remove").click();
  await dragHighlight(page, [0.3, 0.4], [0.7, 0.43]);
  await settle(page);
  const highlight = await measure();
  assert.equal(highlight.clash, 0, "highlight hit areas do not overlap");
  assert.ok(highlight.covered < 0.15, `highlight handles cover ${Math.round(highlight.covered * 100)}%`);
}, { viewport: { width: 375, height: 667 }, touch: true });

add("PDF-006-mouse-resize", async (page) => {
  await open(page, single);
  await openEditor(page);
  await dragHighlight(page, [0.2, 0.3], [0.6, 0.5]);
  const rect = () => marks(page).first().evaluate((node) => ["left", "top", "width", "height"].map((key) => parseFloat(node.style[key])));
  const layer = await page.locator("[data-mark-layer]").boundingBox();
  for (const zoom of [null, "Zoom in"]) {
    if (zoom) await inEditor(page, zoom).click();
    await settle(page);
    const before = await rect();
    const handle = await page.locator('[data-handle="1,1"]').boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2 + 40, handle.y + handle.height / 2 + 20, { steps: 5 });
    await page.mouse.up();
    const after = await rect();
    assert.deepEqual(after.slice(0, 2).map(Math.round), before.slice(0, 2).map(Math.round), "the opposite corner stays put");
    assert.ok(after[2] > before[2] && after[3] > before[3]);
    if (!zoom) assert.ok(Math.abs((after[2] - before[2]) / 100 * layer.width - 40) < 2, "resizes by the distance dragged");
  }
  const start = await rect();
  const box = await marks(page).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  const moved = await rect();
  assert.ok(moved[0] > start[0] && Math.abs(moved[2] - start[2]) < 0.01, "dragging the middle moves it");
});

add("PDF-006-touch", async (page) => {
  await open(page, single);
  await openEditor(page);
  const client = await page.context().newCDPSession(page);
  const swipe = async (from, to) => {
    const at = (t) => [{ x: from[0] + (to[0] - from[0]) * t, y: from[1] + (to[1] - from[1]) * t }];
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
    for (let i = 1; i <= 8; i += 1) await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i / 8) });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page, 200);
  };
  await tool(page, "highlight").click();
  const layer = await page.locator("[data-mark-layer]").boundingBox();
  await swipe([layer.x + 60, layer.y + 100], [layer.x + 200, layer.y + 160]);
  assert.equal(await marks(page).count(), 1, "a finger draws a highlight");
  await tool(page, "select").click();
  await marks(page).first().tap();
  const rect = () => marks(page).first().evaluate((node) => ["left", "top", "width", "height"].map((key) => parseFloat(node.style[key])));
  const before = await rect();
  const handle = await page.locator('[data-handle="1,1"]').boundingBox();
  const grip = [handle.x + handle.width / 2, handle.y + handle.height / 2];
  await swipe(grip, [grip[0] + 40, grip[1] + 30]);
  const resized = await rect();
  assert.ok(resized[2] > before[2] && resized[3] > before[3], "a finger resizes it");
  const box = await marks(page).first().boundingBox();
  const middle = [box.x + box.width / 2, box.y + box.height / 2];
  const stage = editor(page).locator('[aria-label="Scrollable PDF page"]');
  const scroll = await stage.evaluate((node) => node.scrollTop);
  await swipe(middle, [middle[0], middle[1] + 50]);
  assert.ok((await rect())[1] > resized[1], "a finger moves it");
  assert.equal(await stage.evaluate((node) => node.scrollTop), scroll, "without scrolling the page");
  for (let i = 0; i < 4; i += 1) await inEditor(page, "Zoom in").click();
  await tool(page, "highlight").click();
  await tool(page, "select").click();
  await settle(page, 400);
  await stage.evaluate((node) => { node.scrollTo(0, 0); });
  const view = await stage.boundingBox();
  const count = await marks(page).count();
  await swipe([view.x + view.width - 30, view.y + view.height - 40], [view.x + view.width - 30, view.y + view.height - 240]);
  assert.ok(await stage.evaluate((node) => node.scrollTop) > 50, "a swipe on the page scrolls");
  assert.equal(await marks(page).count(), count);
}, { viewport: PHONE, touch: true, engines: ["chromium"] });

add("PDF-007-preview", async (page, shot) => {
  await open(page, [alpha, beta]);
  await page.getByRole("button", { name: "Preview output page 1", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Full-page preview" });
  const stage = dialog.getByRole("region", { name: "Scrollable PDF page" });
  await stage.locator("canvas:not(.invisible)").waitFor();
  const view = () => stage.evaluate((node) => {
    const paper = node.querySelector("canvas").getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return { left: node.scrollLeft, top: node.scrollTop, wide: node.scrollWidth > node.clientWidth, share: paper.width / box.width, gaps: [paper.left - box.left, box.right - paper.right] };
  });
  const first = await view();
  assert.equal(first.wide, false, "the page fits the width at first");
  assert.ok(Math.abs(first.gaps[0] - first.gaps[1]) <= 2, "centred");
  await shot("fit");
  for (let i = 0; i < 4; i += 1) await dialog.getByRole("button", { name: "Zoom in" }).click();
  await settle(page, 400);
  for (const [x, y] of [[0, 0], [1, 1]]) {
    await stage.evaluate((node, [a, b]) => { node.scrollTo(a * node.scrollWidth, b * node.scrollHeight); }, [x, y]);
    const seen = await stage.evaluate((node, end) => {
      const paper = node.querySelector("canvas").getBoundingClientRect();
      const box = node.getBoundingClientRect();
      return end ? paper.right <= box.right && paper.bottom <= box.bottom : paper.left >= box.left && paper.top >= box.top;
    }, x);
    assert.ok(seen, "every edge can be reached");
  }
  await shot("zoomed");
  const zoomed = await view();
  await dialog.getByRole("button", { name: "Next preview page" }).click();
  await settle(page, 500);
  const next = await view();
  assert.equal(next.top, 0, "the next page starts at its top");
  assert.ok(Math.abs(next.share - zoomed.share) < 0.05, `zoom is relative to each page's width (${zoomed.share} then ${next.share})`);
  assert.equal(await pageOverflow(page), 0);
  await dialog.getByRole("button", { name: "Edit page" }).click();
  await editor(page).waitFor();
  assert.match((await editorState(page)).page, /2.*5/);
}, { viewport: PHONE, touch: true });

for (const [width, height] of VIEWPORTS) {
  add(`PDF-008-layout-${width}x${height}`, async (page, shot) => {
    await open(page, [alpha, { ...beta, name: "a-very-long-file-name-that-does-not-fit-on-a-phone-screen-2026.pdf" }]);
    const footer = page.locator("footer").filter({ has: exportSelected(page) });
    assert.equal(await exportSelected(page).isDisabled(), true, "nothing selected");
    await card(page, 1).click();
    await card(page, 2).click();
    assert.equal(await exportSelected(page).isEnabled(), true);
    assert.equal(await pageOverflow(page), 0, "organizer overflow");
    await shot("organizer");
    const bar = await footer.boundingBox();
    assert.ok(bar.height <= Math.max(110, height * 0.2), `the export bar is ${Math.round(bar.height)}px of ${height}px`);
    const buttons = await footer.getByRole("button").evaluateAll((nodes) => nodes.map((node) => [node.scrollWidth <= node.clientWidth + 1, node.getBoundingClientRect().height >= 44]));
    assert.deepEqual(buttons, [[true, true], [true, true]], "button labels fit");
    // Tab onto the last card: a focused control must not sit behind the sticky bar.
    const last = page.getByRole("button", { name: "Preview output page 5", exact: true });
    await page.evaluate(() => { window.scrollTo(0, 0); });
    await last.focus();
    await settle(page, 300);
    const [target, covered] = [await last.boundingBox(), await footer.boundingBox()];
    assert.ok(target.y >= 0 && target.y + target.height <= covered.y + 1, `focused control ends at ${Math.round(target.y + target.height)}, bar starts at ${Math.round(covered.y)}`);
    await openEditor(page, 1);
    assert.equal(await pageOverflow(page), 0, "editor overflow");
    await startText(page, 0.3, 0.3);
    await textBox(page).fill("Layout");
    await settle(page, 300);
    await shot("editor-text");
    const inside = await page.evaluate(() => {
      const root = document.querySelector('section[aria-label="Page editor"]');
      const names = ["Done", "Apply text"];
      return names.map((name) => {
        const box = [...root.querySelectorAll("button")].find((node) => node.textContent.trim() === name).getBoundingClientRect();
        return box.left >= 0 && box.right <= window.innerWidth && box.top >= 0 && box.bottom <= window.innerHeight;
      }).concat(root.scrollWidth <= root.clientWidth);
    });
    assert.deepEqual(inside, [true, true, true], "Done and Apply are on screen, no sideways scrolling");
  }, { viewport: { width, height }, touch: width < 1024 });
}

add("PDF-009-draft-lifecycle", async (page) => {
  await open(page, single);
  await openEditor(page);
  const button = (name) => inEditor(page, name);
  const count = async () => (await page.getByRole("button", { name: /^Marks on this page/ }).textContent()).match(/\((\d+)\)/)[1];
  await startText(page);
  assert.equal(await count(), "0", "an empty box is not a mark yet");
  await button("Cancel changes").click();
  assert.equal(await marks(page).count(), 0, "cancel removes a new box");
  await startText(page);
  await button("Apply text").click();
  assert.equal(await marks(page).count(), 0, "applying nothing adds nothing");
  await startText(page);
  await button("Duplicate").click({ force: true });
  assert.equal(await marks(page).count(), 1, "an empty box is not copied");
  await button("Undo").click();
  assert.equal(await marks(page).count(), 0, "undo removes a new box");
  await dragHighlight(page, [0.2, 0.7], [0.6, 0.8]);
  await startText(page);
  await button("Undo").click();
  assert.equal(await marks(page).count(), 1, "undoing an empty box leaves earlier marks alone");
  await startText(page);
  await textBox(page).fill("First");
  await tool(page, "select").click();
  assert.equal(await count(), "2", "changing tool applies the text");
  await marks(page).nth(1).dblclick();
  await textBox(page).fill("Second");
  await button("Cancel changes").click();
  assert.match(await marks(page).nth(1).getAttribute("aria-label"), /First/, "cancel restores the earlier text");
  await marks(page).nth(1).dblclick();
  await textBox(page).fill("Third");
  await button("Undo").click();
  assert.match(await marks(page).nth(1).getAttribute("aria-label"), /First/);
  await button("Undo").click();
  assert.equal(await marks(page).count(), 1);
  // Redo is available here; a new draft must not be thrown away by it.
  await startText(page);
  await textBox(page).fill("Newer");
  assert.equal(await button("Redo").getAttribute("aria-disabled"), "true", "redo waits while text is being edited");
  await button("Redo").click({ force: true });
  assert.equal(await textBox(page).inputValue(), "Newer");
  await button("Done").click();
  const { bytes } = await save(page, () => downloadAll(page).click());
  assert.match((await readPdf(bytes))[0].text, /Newer/, "Done keeps pending text");
});

add("PDF-009-page-change", async (page) => {
  await open(page, beta);
  await openEditor(page);
  await startText(page);
  await textBox(page).fill("Before moving on");
  await page.getByRole("button", { name: "Next page" }).click();
  await page.locator("[data-mark-layer]").waitFor();
  assert.equal(await marks(page).count(), 0);
  await page.getByRole("button", { name: "Previous page" }).click();
  await marks(page).first().waitFor();
  assert.match(await marks(page).first().getAttribute("aria-label"), /Before moving on/);
});

add("PDF-009-phone-close-sheet", async (page) => {
  await open(page, single);
  await openEditor(page);
  await startText(page, 0.2, 0.3);
  assert.equal((await page.locator('[role="toolbar"] button').last().textContent()).trim(), "Marks", "an empty box is not counted");
  await page.getByRole("button", { name: "Close panel" }).click();
  await settle(page);
  assert.equal(await marks(page).count(), 0, "closing an empty form leaves nothing behind");
  await startText(page, 0.2, 0.3);
  await textBox(page).fill("Closed early");
  await page.getByRole("button", { name: "Close panel" }).click();
  await settle(page);
  assert.equal(await marks(page).count(), 1, "closing the form keeps typed text");
}, { viewport: PHONE, touch: true });

add("PDF-009-signatures", async (page) => {
  await open(page, single);
  await openEditor(page);
  await tool(page, "signature").click();
  await page.getByRole("button", { name: "type", exact: true }).click();
  await page.getByRole("textbox", { name: "Name to sign" }).fill("Sample Signer");
  await page.getByRole("button", { name: "Choose position" }).click();
  await page.getByRole("button", { name: "Place automatically" }).click();
  assert.equal(await marks(page).count(), 1);
  await tool(page, "signature").click();
  await page.getByRole("button", { name: "upload", exact: true }).click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 40;
    canvas.getContext("2d").fillRect(5, 5, 110, 30);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.getByLabel("Signature image file").setInputFiles({ name: "signature.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await page.getByRole("button", { name: "Choose position" }).click();
  await clickPage(page, 0.3, 0.3);
  assert.equal(await marks(page).count(), 2);
  await page.keyboard.press("Control+z");
  assert.equal(await marks(page).count(), 1);
  await page.keyboard.press("Control+Shift+z");
  assert.equal(await marks(page).count(), 2);
  await marks(page).nth(1).focus();
  await page.keyboard.press("Delete");
  assert.equal(await marks(page).count(), 1);
});

for (const theme of ["light", "dark"]) {
  for (const [name, options] of [["desktop", {}], ["phone", { viewport: PHONE, touch: true }]]) {
    add(`PDF-010-axe-${theme}-${name}`, async (page, shot) => {
      const found = [];
      const scan = async (state, include) => {
        await settle(page, 300);
        await shot(state);
        found.push(...(await axe(page, include)).map((item) => `${state} - ${item}`));
      };
      await open(page);
      const workspace = 'section[aria-label="PDF Studio workspace"]';
      await scan("empty", workspace);
      await page.getByRole("button", { name: "Try sample PDFs" }).click();
      await page.getByRole("heading", { name: "Pages", exact: true }).waitFor();
      await card(page, 1).click();
      await scan("organizer", workspace);
      await openEditor(page);
      await dragHighlight(page, [0.1, 0.5], [0.5, 0.56]);
      await scan("highlight", "dialog[open]");
      await startText(page, 0.15, 0.7);
      await textBox(page).fill("Theme check");
      await scan("text", "dialog[open]");
      await page.getByRole("button", { name: "Apply text" }).click();
      await tool(page, "signature").click();
      await scan("signature", "dialog[open]");
      await back(page);
      await leaveDialog(page).waitFor();
      await scan("leave", 'dialog[aria-labelledby="pdf-leave-title"]');
      assert.deepEqual(found, []);
    }, { ...options, theme });
  }
}

add("PDF-012-keyboard", async (page) => {
  await open(page, "samples");
  const opener = page.getByRole("button", { name: "Edit page" });
  await opener.focus();
  await page.keyboard.press("Enter");
  await editor(page).waitFor();
  await page.locator("[data-mark-layer]").waitFor();
  await tool(page, "highlight").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Add highlight without drawing" }).focus();
  await page.keyboard.press("Enter");
  await marks(page).first().focus();
  const left = () => marks(page).first().evaluate((node) => parseFloat(node.style.left));
  const before = await left();
  await page.keyboard.press("ArrowRight");
  assert.ok(await left() > before);
  await back(page);
  await leaveDialog(page).waitFor();
  for (const key of ["Tab", "Tab", "Tab", "Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    assert.equal(await leaveDialog(page).evaluate((node) => node.contains(document.activeElement)), true, "focus is trapped");
  }
  await page.keyboard.press("Escape");
  await leaveDialog(page).waitFor({ state: "hidden" });
  assert.equal(await marks(page).first().evaluate((node) => node === document.activeElement), true, "focus returns to the mark");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await editor(page).waitFor({ state: "hidden" });
  assert.equal(await opener.evaluate((node) => node === document.activeElement), true, "focus returns to Edit page");
}, { viewport: { width: 1440, height: 900 } });

add("PDF-016-errors-and-limits", async (page) => {
  const locked = await makePdf([{ label: "Locked" }]);
  locked.context.trailerInfo.Encrypt = locked.context.register(locked.context.obj({ Filter: "Standard", V: 1, R: 2, P: -4 }));
  const many = await PDFDocument.create();
  for (let i = 0; i < 301; i += 1) many.addPage([100, 100]);
  const big = join(OUTPUT, `big-${ENGINE}.pdf`);
  await writeFile(big, Buffer.alloc(51 * 1024 * 1024));
  await open(page);
  const input = page.locator('input[type="file"][accept*="pdf"]');
  for (const [files, message] of [
    [file("broken.pdf", "not a pdf"), /broken\.pdf: could not open this PDF/],
    [file("locked.pdf", await locked.save({ useObjectStreams: false })), /locked\.pdf: encrypted or password-protected/],
    [file("many.pdf", await many.save()), /many\.pdf: exceeds the 300-page/],
    [big, /exceeds the 50 MB/],
  ]) {
    await input.setInputFiles(files);
    await page.getByText(message).waitFor({ timeout: 30000 });
  }
  await input.setInputFiles(single);
  await page.getByRole("heading", { name: "Pages", exact: true }).waitFor();
});

add("PDF-018-offline-private", async (page) => {
  const requests = [];
  await open(page, "samples");
  await openEditor(page);
  await startText(page);
  await textBox(page).fill("Private words");
  page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Apply text" }).click();
  await drawSignature(page);
  await page.getByRole("button", { name: "Place automatically" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  const { bytes } = await save(page, () => downloadAll(page).click());
  assert.match((await readPdf(bytes))[0].text, /Private words/);
  const sent = requests.filter((entry) => !/ (blob|data):/.test(entry) && (!entry.startsWith("GET") || /Private|sample/i.test(decodeURIComponent(entry))));
  assert.deepEqual(sent, [], "nothing is sent");
  assert.deepEqual(await page.evaluate(() => Object.entries({ ...localStorage, ...sessionStorage }).filter(([, value]) => /Private words|Sample Invoice/.test(value)).map(([key]) => key)), []);
  await page.context().setOffline(false);
});

add("PDF-019-scan-previews", async (page) => {
  // Scanners often store pages this way. Without the pdf.js image decoders they look blank.
  const samples = JSON.parse(await readFile(new URL("./fixtures/pdf-samples.json", import.meta.url), "utf8"));
  await open(page, ["jpeg2000", "fax"].map((key) => file(`${key}.pdf`, Buffer.from(samples[key], "base64"))));
  await page.waitForFunction(() => document.querySelectorAll("ol > li canvas.visible").length === 2, undefined, { timeout: 20000 });
  const colors = await page.locator("ol > li canvas").evaluateAll((nodes) => nodes.map((node) => [...node.getContext("2d").getImageData(node.width / 2, node.height / 2, 1, 1).data].slice(0, 3)));
  for (const [at, wanted] of [[220, 30, 30], [0, 0, 0]].entries()) assert.ok(colors[at].every((value, i) => Math.abs(value - wanted[i]) <= 12), `${colors[at]}`);
});

add("PDF-018-cleanup", async (page) => {
  await page.addInitScript(() => {
    const live = window.__qaLive = { beforeunload: 0, popstate: 0, urls: 0 };
    for (const [method, by] of [["addEventListener", 1], ["removeEventListener", -1]]) {
      const original = window[method];
      window[method] = function (type, ...rest) {
        if (type in live) live[type] += by;
        return original.call(this ?? window, type, ...rest);
      };
    }
    const [create, revoke] = [URL.createObjectURL, URL.revokeObjectURL];
    URL.createObjectURL = (blob) => { live.urls += 1; return create.call(URL, blob); };
    URL.revokeObjectURL = (url) => { live.urls -= 1; revoke.call(URL, url); };
    // Download links are kept for 40 seconds on purpose. Shortened here.
    const timer = window.setTimeout;
    window.setTimeout = (run, delay, ...rest) => timer.call(window, run, delay === 40000 ? 400 : delay, ...rest);
  });
  await open(page, "samples");
  const start = await page.evaluate(() => ({ ...window.__qaLive, length: window.history.length }));
  for (let i = 0; i < 4; i += 1) {
    await openEditor(page, (i % 4) + 1);
    await back(page);
    await leaveDialog(page).waitFor();
    await page.getByRole("button", { name: "Keep editing" }).click();
    if (await editor(page).isVisible()) await page.getByRole("button", { name: "Done" }).click();
  }
  await save(page, () => downloadAll(page).click());
  await settle(page, 1500);
  assert.deepEqual(await page.evaluate(() => ({ ...window.__qaLive, length: window.history.length })), start);
}, { viewport: { width: 1440, height: 900 } });

// ------------------------------------------------- images, drawing and page order

/** Draws a page of a finished PDF outside the browser and reads colours at fractions of the page. */
async function look(bytes, number, points) {
  const task = getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  const page = await (await task.promise).getPage(number);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
  await page.render({ canvas, viewport }).promise;
  const context = canvas.getContext("2d");
  const colors = points.map(([x, y]) => [...context.getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height), 1, 1).data].slice(0, 3));
  await task.destroy();
  return colors;
}
const penLine = async (page, points) => {
  const box = await page.locator("[data-mark-layer]").boundingBox();
  const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
  await page.mouse.move(...at(points[0]));
  await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(...at(point), { steps: 5 });
  await page.mouse.up();
};
const isRed = ([r, g, b]) => r > 140 && g < 110 && b < 110;

add("PDF-030-image", async (page, shot) => {
  const picture = createCanvas(200, 100);
  const context = picture.getContext("2d");
  context.fillStyle = "#00c800";
  context.fillRect(0, 0, 100, 100);
  const png = { name: "logo.png", mimeType: "image/png", buffer: picture.toBuffer("image/png") };
  await open(page, [single]);
  await openEditor(page);
  await tool(page, "image").click();
  await page.locator("[data-image-input]").setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("no") });
  await page.getByText("could not open this image").waitFor();
  await page.locator("[data-image-input]").setInputFiles(png);
  await marks(page).first().waitFor();
  await inEditor(page, "Turn right").click();
  await settle(page);
  await inEditor(page, "Undo").click();
  const place = await marks(page).first().evaluate((node) => ["left", "top", "width", "height"].map((key) => parseFloat(node.style[key]) / 100));
  await marks(page).first().focus();
  await page.keyboard.press("Shift+ArrowDown");
  await shot("image");
  await inEditor(page, "Done").click();
  const { bytes } = await save(page, () => downloadAll(page).click());
  const [left, right] = await look(bytes, 1, [[place[0] + place[2] * 0.25, place[1] + 0.05 + place[3] / 2], [place[0] + place[2] * 0.75, place[1] + 0.05 + place[3] / 2]]);
  assert.ok(left[1] > 180 && left[0] < 40, `the picture is where the editor showed it: ${left}`);
  assert.ok(Math.min(...right) > 200, `see-through parts stay see-through: ${right}`);
});

add("PDF-031-draw", async (page, shot) => {
  await open(page, [alpha]);
  // Every page of the sample, because they are turned in different ways.
  for (const position of [1, 2, 3]) {
    await openEditor(page, position);
    await tool(page, "draw").click();
    await inEditor(page, "Red").click();
    await page.getByRole("combobox", { name: "Line thickness" }).selectOption("8");
    await penLine(page, [[0.2, 0.6], [0.4, 0.6]]);
    await penLine(page, [[0.2, 0.7], [0.4, 0.7]]);
    assert.equal(await marks(page).count(), 1, "pen lines join one drawing");
    await inEditor(page, "Undo").click();
    assert.equal(await marks(page).count(), 1, "undo takes back one line");
    await inEditor(page, "Rectangle").click();
    await penLine(page, [[0.6, 0.6], [0.8, 0.8]]);
    await inEditor(page, "Circle").click();
    await inEditor(page, "Add circle without drawing").click();
    assert.equal(await marks(page).count(), 3);
    await page.keyboard.press("Delete");
    if (position === 1) await shot("draw");
    await inEditor(page, "Done").click();
  }
  const { bytes } = await save(page, () => downloadAll(page).click());
  for (const number of [1, 2, 3]) {
    const colors = await look(bytes, number, [[0.3, 0.6], [0.3, 0.7], [0.6, 0.7], [0.7, 0.8], [0.7, 0.7]]);
    assert.deepEqual(colors.map(isRed), [true, false, true, true, false], `page ${number}: ${colors.join(" | ")}`);
  }
});

add("PDF-032-draw-touch", async (page) => {
  await open(page, [single]);
  await openEditor(page);
  await tool(page, "draw").click();
  const before = await page.getByRole("region", { name: "Scrollable PDF page" }).evaluate((node) => node.scrollTop);
  const box = await page.locator("[data-mark-layer]").boundingBox();
  const client = await page.context().newCDPSession(page);
  const send = (type, x, y) => client.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: box.x + box.width * x, y: box.y + box.height * y }] });
  await send("touchStart", 0.3, 0.3);
  for (let at = 1; at <= 8; at += 1) await send("touchMove", 0.3 + at * 0.03, 0.3 + at * 0.03);
  await send("touchEnd");
  await marks(page).first().waitFor();
  assert.equal(await page.getByRole("region", { name: "Scrollable PDF page" }).evaluate((node) => node.scrollTop), before, "drawing does not scroll the page");
}, { viewport: PHONE, touch: true, engines: ["chromium"] });

add("PDF-033-order-and-link", async (page) => {
  await page.goto(`${ORIGIN}${TOOL}?task=sign`, { waitUntil: "load" });
  await page.getByRole("heading", { name: "Sign a PDF", exact: true }).first().waitFor();
  await page.waitForFunction(() => Object.keys(document.querySelector('input[type="file"]') ?? {}).some((key) => key.startsWith("__react")));
  await settle(page, 500);
  await page.locator('input[type="file"]').first().setInputFiles([alpha, beta]);
  await page.getByRole("heading", { name: "Pages", exact: true }).waitFor();
  assert.equal(await page.getByRole("group", { name: "Task help" }).getByRole("combobox").inputValue(), "sign");
  const order = async (trigger) => (await readPdf((await save(page, trigger)).bytes)).map((item) => item.text ?? item);
  const first = await order(() => downloadAll(page).click());
  await page.getByRole("button", { name: "Reverse order" }).click();
  assert.deepEqual(await order(() => downloadAll(page).click()), [...first].reverse());
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Select even" }).click();
  assert.deepEqual(await order(() => exportSelected(page).click()), [first[1], first[3]]);
  await page.getByRole("button", { name: "Select odd" }).click();
  assert.deepEqual(await order(() => exportSelected(page).click()), [first[0], first[2], first[4]]);
});

// -------------------------------------------- entry screen and discovery

const TASKS = {
  merge: "Merge PDFs", sign: "Sign a PDF", extract: "Extract pages", reorder: "Reorder pages", remove: "Remove pages",
  rotate: "Rotate pages", text: "Add text", highlight: "Highlight areas", image: "Add an image", draw: "Draw on a page", duplicate: "Duplicate pages",
};
const pagesHeading = (page) => page.getByRole("heading", { name: "Pages", exact: true });
const chosenTask = (page) => taskHelp(page).getByRole("combobox").inputValue();

async function pick(page, trigger, files) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), trigger.click()]);
  assert.equal(chooser.isMultiple(), true, "several files can be chosen");
  if (files) await chooser.setFiles(files);
}

/** Fires a drag event the way the browser does, with real File objects. */
const drag = (page, type, files = [], leaving = false) => page.evaluate(({ type, files, leaving }) => {
  const data = new DataTransfer();
  for (const { name, mime, bytes } of files) data.items.add(new File([new Uint8Array(bytes)], name, { type: mime }));
  const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, relatedTarget: leaving ? null : document.body });
  document.querySelector("h1").dispatchEvent(event);
  return event.defaultPrevented;
}, { type, leaving, files: files.map((item) => ({ name: item.name, mime: item.mimeType, bytes: [...item.buffer] })) });
const dropState = (page) => page.locator("[data-drop-state]").getAttribute("data-drop-state");
const textFile = { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") };

for (const [id, title] of Object.entries(TASKS)) {
  add(`PDF-020-task-${id}`, async (page) => {
    await open(page);
    assert.match(await taskCard(page, id).textContent(), new RegExp(`^${title}`));
    await pick(page, taskCard(page, id), [alpha, beta]);
    await pagesHeading(page).waitFor();
    assert.equal(await chosenTask(page), id, "the task is kept after the import");
    assert.equal(await taskHelp(page).evaluate((node) => node === document.activeElement), true, "focus moves to the next step");
    assert.equal(await card(page, 5).count(), 1, "both files are open");
    assert.equal(await page.locator("dialog[open]").count(), 0, "nothing opens by itself");
    const editing = { sign: "signature", text: "text", highlight: "highlight", image: "image", draw: "draw" }[id];
    if (!editing) return;
    assert.equal(await taskHelp(page).getByRole("button", { name: "Select one page first" }).isDisabled(), true, "no page is assumed");
    await card(page, 2).click();
    await taskHelp(page).getByRole("button", { name: /page 2$/ }).click();
    await editor(page).waitFor();
    const state = await editorState(page);
    assert.equal(state.tool, editing);
    assert.match(state.page, /2.*5/);
  });
}

add("PDF-020-sign-phone", async (page, shot) => {
  await open(page);
  await pick(page, taskCard(page, "sign"), single);
  await taskHelp(page).getByRole("button", { name: "Sign page 1" }).click();
  await editor(page).waitFor();
  for (const name of ["draw", "type", "upload"]) assert.equal(await inEditor(page, name).isVisible(), true, name);
  await shot("signature");
  await page.locator("[data-mark-layer]").waitFor();
  await inEditor(page, "type").click();
  await page.getByLabel("Name to sign").fill("Sample Person");
  await page.getByRole("button", { name: "Choose position" }).click();
  await page.getByRole("button", { name: "Place for me" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  const { bytes } = await save(page, () => downloadAll(page).click());
  assert.equal((await readPdf(bytes))[0].images, 1);
}, { viewport: PHONE, touch: true });

add("PDF-021-cancel-and-invalid", async (page) => {
  await open(page);
  await pick(page, taskCard(page, "sign"));
  await page.locator('input[type="file"][accept*="pdf"]').evaluate((node) => { node.dispatchEvent(new Event("cancel", { bubbles: true })); });
  assert.equal(new URL(page.url()).pathname, TOOL);
  assert.equal(await chooseFiles(page).isEnabled(), true);
  await pick(page, chooseFiles(page), single);
  await pagesHeading(page).waitFor();
  assert.equal(await chosenTask(page), "", "a cancelled task is forgotten");
  await page.reload();
  await settle(page, 1000);
  await pick(page, taskCard(page, "extract"), [file("broken.pdf", "not a pdf"), textFile]);
  const alert = page.locator('section[aria-label="PDF Studio workspace"]').getByRole("alert");
  await alert.waitFor();
  assert.match(await alert.textContent(), /broken\.pdf: could not open.*notes\.txt: only PDF files/s);
  await settle(page);
  const box = await alert.boundingBox();
  assert.ok(box.y >= 60 && box.y + box.height <= PHONE.height, "the message is on screen");
  await pick(page, chooseFiles(page), alpha);
  await pagesHeading(page).waitFor();
  assert.equal(await alert.count(), 0);
  assert.equal(await chosenTask(page), "extract", "the task survives a failed attempt");
}, { viewport: PHONE, touch: true });

add("PDF-022-keeps-workspace", async (page) => {
  await open(page, alpha);
  await card(page, 1).click();
  await page.getByRole("button", { name: "Rotate right", exact: true }).click();
  let choosers = 0;
  page.on("filechooser", () => { choosers += 1; });
  await page.locator("#everyday-uses").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Extract pages" }).last().click();
  await settle(page);
  assert.equal(await chosenTask(page), "extract");
  assert.equal(await taskHelp(page).evaluate((node) => node === document.activeElement), true);
  await taskHelp(page).getByRole("combobox").selectOption("sign");
  assert.equal(await taskHelp(page).getByRole("button", { name: "Sign page 1" }).isEnabled(), true);
  assert.equal(choosers, 0, "no files are asked for");
  assert.equal(await card(page, 3).count(), 1);
  assert.equal(await card(page, 1).getAttribute("aria-pressed"), "true", "the selection stays");
  await pick(page, page.getByRole("button", { name: "Add PDFs" }), beta);
  await card(page, 5).waitFor();
  assert.equal(await chosenTask(page), "sign", "adding files keeps the task");
  const { bytes } = await save(page, () => downloadAll(page).click());
  assert.deepEqual((await readPdf(bytes)).map((item) => item.rotate), [90, 0, 90, 0, 0]);
});

add("PDF-023-drag-and-drop", async (page, shot) => {
  await open(page);
  assert.equal(await drag(page, "dragover", [single]), true);
  await page.getByRole("heading", { name: "Drop to add PDFs" }).waitFor();
  assert.equal(await dropState(page), "ready");
  await shot("drag-ready");
  await drag(page, "dragleave", [single]);
  assert.equal(await dropState(page), "ready", "moving between elements is not leaving");
  await drag(page, "dragleave", [single], true);
  await page.getByRole("heading", { name: "Add your PDFs" }).waitFor();
  await drag(page, "dragover", [textFile]);
  await page.getByRole("heading", { name: "Only PDF files can be added" }).waitFor();
  await shot("drag-rejected");
  assert.equal(await drag(page, "drop", [textFile]), true, "the browser does not open the file");
  await page.getByText("notes.txt: only PDF files can be added.").waitFor();
  assert.equal(await dropState(page), "idle");
  assert.equal(await drag(page, "drop", [alpha]), true);
  await pagesHeading(page).waitFor();
  await drag(page, "dragover", [beta]);
  await page.getByText("Drop to add PDFs").waitFor();
  await shot("drag-workspace");
  await drag(page, "drop", [beta]);
  await card(page, 5).waitFor();
  assert.equal(await page.getByText("Drop to add PDFs").count(), 0);
  await openEditor(page);
  assert.equal(await drag(page, "drop", [single]), true, "still blocked from opening");
  await page.getByRole("button", { name: "Done" }).click();
  assert.equal(await card(page, 6).count(), 0, "nothing is added behind an open editor");
});

for (const [width, height] of VIEWPORTS) {
  add(`PDF-024-entry-${width}x${height}`, async (page, shot) => {
    await open(page);
    assert.equal(await page.evaluate(() => window.scrollY), 0, "the page does not scroll by itself");
    await shot("entry");
    assert.equal(await pageOverflow(page), 0);
    const choose = await chooseFiles(page).boundingBox();
    if (height >= 560) assert.ok(choose.y + choose.height <= height, "the main button is on the first screen");
    const cards = await page.locator("[data-pdf-task]").evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { bottom: box.bottom, tall: box.height >= 44, fits: node.scrollWidth <= node.clientWidth + 1 };
    }));
    assert.equal(cards.length, 11);
    assert.ok(cards.every((item) => item.tall && item.fits), JSON.stringify(cards));
    if (width >= 1280) assert.ok(cards[0].bottom <= height, "cards start on the first screen");
    await page.evaluate(() => { for (const node of document.querySelectorAll("main details")) node.open = true; });
    assert.equal(await pageOverflow(page), 0, "guides overflow");
  }, { viewport: { width, height }, touch: width < 1024 });
}

for (const theme of ["light", "dark"]) {
  add(`PDF-025-page-axe-${theme}`, async (page, shot) => {
    await open(page);
    await page.evaluate(() => { for (const node of document.querySelectorAll("main details")) node.open = true; });
    await settle(page);
    await page.screenshot({ path: join(OUTPUT, `PDF-025-full-${theme}.png`), fullPage: true, animations: "disabled" });
    assert.deepEqual(await axe(page, "main"), []);
    await drag(page, "dragover", [textFile]);
    await settle(page);
    assert.deepEqual(await axe(page, "[data-drop-state]"), []);
    await shot("rejected");
  }, { theme });
}

add("PDF-026-keyboard-entry", async (page) => {
  await open(page);
  const ring = () => taskCard(page, "merge").evaluate((node) => getComputedStyle(node).boxShadow);
  const resting = await ring();
  await chooseFiles(page).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  assert.equal(await taskCard(page, "merge").evaluate((node) => node === document.activeElement), true, "cards follow the main button");
  await settle(page);
  assert.notEqual(await ring(), resting, "focus is visible");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.keyboard.press("Enter")]);
  await chooser.setFiles(alpha);
  await pagesHeading(page).waitFor();
  assert.equal(await chosenTask(page), "merge");
  // Opens and closes a guide from the keyboard.
  const summary = page.locator("main summary").first();
  await summary.focus();
  await page.keyboard.press("Enter");
  assert.equal(await summary.evaluate((node) => node.parentElement.open), true);
}, { engines: ["chromium", "firefox"] });

add("PDF-027-server-html", async (page) => {
  const html = await (await page.request.get(ORIGIN + TOOL)).text();
  for (const text of [...Object.values(TASKS), "How to add Arabic text to a PDF", "How to upload a signature image", "Three ways to sign a PDF", "How PDF Studio helps in everyday life", "Frequently asked questions", "not a certificate-based digital signature"]) {
    assert.ok(html.includes(text), text);
  }
  assert.match(html, /<link rel="canonical" href="[^"]+\/tools\/pdf-page-organizer"/);
  assert.match(html, /<title>PDF Studio: Merge, Sign/);
  const engine = [];
  page.on("response", (response) => { if (/\.(mjs|js|ttf|wasm)/.test(response.url())) engine.push(response.url()); });
  await open(page);
  await page.waitForLoadState("networkidle");
  const before = engine.length;
  assert.equal(engine.some((url) => /pdf\.worker|NotoSans/.test(url)), false, "the PDF engine waits for a file");
  await page.getByRole("button", { name: "Try sample PDFs" }).click();
  await pagesHeading(page).waitFor();
  assert.ok(engine.length > before, "it loads when a file is opened");
});

add("PDF-028-private-import", async (page) => {
  await open(page);
  const sent = [];
  page.on("request", (request) => { if (request.method() !== "GET" || /alpha/i.test(request.url())) sent.push(`${request.method()} ${request.url()} ${request.postData()?.slice(0, 80) ?? ""}`); });
  await pick(page, taskCard(page, "merge"), [alpha, beta]);
  await pagesHeading(page).waitFor();
  await save(page, () => downloadAll(page).click());
  assert.deepEqual(sent, [], "nothing is sent");
});

// ------------------------------------------------------------------ runner

const browser = await playwright[ENGINE].launch();
const results = [];
const queue = cases.filter((item) => (!ONLY || ONLY.test(item.id)) && (!item.engines || item.engines.includes(ENGINE)));

async function run({ id, run: body, viewport, touch, theme = "light" }) {
  const context = await browser.newContext({
    viewport, colorScheme: theme, reducedMotion: "reduce", acceptDownloads: true,
    hasTouch: Boolean(touch), ...(touch && ENGINE !== "firefox" ? { isMobile: true } : {}),
    ...(process.env.QA_HEADERS ? { extraHTTPHeaders: JSON.parse(process.env.QA_HEADERS) } : {}),
  });
  context._qaTouch = touch;
  await context.addCookies([{ name: "theme", value: theme, url: ORIGIN }]);
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page._qaNative = [];
  const crashes = [];
  page.on("dialog", (dialog) => { page._qaNative.push(dialog.type()); void dialog.dismiss().catch(() => {}); });
  page.on("pageerror", (error) => crashes.push(error.message));
  const result = { id, browser: `${ENGINE} ${browser.version()}`, viewport, theme, phase: PHASE };
  const shot = (state) => page.screenshot({ path: join(OUTPUT, `${id}__${state}__${ENGINE}__${PHASE}.png`), animations: "disabled" });
  const started = Date.now();
  try {
    await body(page, shot);
    assert.deepEqual(crashes, [], "no uncaught errors");
    result.status = "PASS";
  } catch (error) {
    result.status = "FAIL";
    result.error = String(error.message ?? error).slice(0, 900);
    await shot("failure").catch(() => {});
  }
  result.seconds = Math.round((Date.now() - started) / 100) / 10;
  console.log(`${result.status} ${id} ${result.seconds}s${result.error ? `\n    ${result.error.replaceAll("\n", "\n    ")}` : ""}`);
  results.push(result);
  await context.close();
}

await Promise.all(Array.from({ length: Number(process.env.QA_WORKERS ?? 4) }, async () => {
  while (queue.length) await run(queue.shift());
}));
await browser.close();
await writeFile(join(OUTPUT, `results-${ENGINE}-${PHASE}.json`), JSON.stringify(results, null, 2));
const failed = results.filter((item) => item.status === "FAIL").length;
console.log(`${results.length - failed} of ${results.length} passed on ${ENGINE}.`);
process.exitCode = failed ? 1 : 0;
