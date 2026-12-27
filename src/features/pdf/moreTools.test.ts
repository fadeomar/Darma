// Runs the page, form, colour and attachment tools and reads each new file back.
import { readFileSync } from "node:fs";
import { degrees, PDFDocument, PDFName, PDFString, rgb, StandardFonts } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import { makeBlank } from "@/app/tools/blank-pdf/makeBlank";
import { cropPages } from "@/app/tools/crop-pdf/cropPages";
import { fillForm, readForm, tidyName } from "@/app/tools/fill-pdf-form/formFields";
import { countInteractive, flattenPdf } from "@/app/tools/flatten-pdf/engine";
import { makeGray } from "@/app/tools/grayscale-pdf/makeGray";
import { attachmentName, changeAttachments, isRisky, readAttachments } from "@/app/tools/pdf-attachments/attachments";
import { buildForm, existingNames, fieldProblem, type NewField } from "@/app/tools/pdf-form-builder/buildForm";
import { arrangePages } from "@/app/tools/pdf-n-up/arrangePages";
import { resizePages } from "@/app/tools/resize-pdf/resizePages";
import { addImageWatermark } from "@/app/tools/watermark-pdf/addWatermark";
import { readOperations } from "./contentStream";
import { drawWithPdfium, strongestColor } from "./testPdfium";
import { createFonts, FONT_FILES, type LoadedFonts } from "./textFonts";

let fonts: LoadedFonts;
const loadFonts = async () => fonts;
const signal = new AbortController().signal;
const ignore = () => {};
const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const openWith = async (bytes: Uint8Array) => getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
async function textOf(bytes: Uint8Array, page = 1) {
  const { items } = await (await (await openWith(bytes)).getPage(page)).getTextContent();
  return items.map((item) => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ").trim();
}

/** Every page has a red square in its visible top left corner and a blue one bottom right. */
const TURNS = [0, 90, 180, 270] as const;
async function corners() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  TURNS.forEach((turn, index) => {
    const [width, height] = [400, 600];
    const page = pdf.addPage([width, height]);
    page.setRotation(degrees(turn));
    const topLeft = { 0: [0, height - 50], 90: [0, 0], 180: [width - 50, 0], 270: [width - 50, height - 50] }[turn]!;
    const bottomRight = { 0: [width - 50, 0], 90: [width - 50, height - 50], 180: [0, height - 50], 270: [0, 0] }[turn]!;
    page.drawRectangle({ x: topLeft[0], y: topLeft[1], width: 50, height: 50, color: rgb(1, 0, 0) });
    page.drawRectangle({ x: bottomRight[0], y: bottomRight[1], width: 50, height: 50, color: rgb(0, 0, 1) });
    page.drawText(`Page ${index + 1}`, { x: 180, y: 300, size: 14, font });
  });
  return pdf.save();
}

let source: Uint8Array;
beforeAll(async () => {
  const read = (url: string) => new Uint8Array(readFileSync(`public${url}`));
  fonts = await createFonts({ latin: read(FONT_FILES.latin), arabic: read(FONT_FILES.arabic) });
  source = await corners();
});

describe("crop", () => {
  it("cuts the sides people see on turned pages and leaves other pages alone", async () => {
    const { blob, tooSmall } = await cropPages(source, [1, 2, 3], () => ({ top: 50, left: 50, right: 0, bottom: 0 }), signal, ignore);
    const bytes = await bytesOf(blob);
    expect(tooSmall).toEqual([]);
    for (const page of [1, 2, 3]) {
      const drawn = await drawWithPdfium(bytes, page);
      const sideways = page === 2;
      expect([drawn.width, drawn.height]).toEqual(sideways ? [550, 350] : [350, 550]);
      expect(drawn.at(0.02, 0.02)).toEqual([255, 255, 255]);
      expect(drawn.at(0.97, 0.98)).toEqual([0, 0, 255]);
      expect(await textOf(bytes, page)).toBe(`Page ${page}`);
    }
    const untouched = await drawWithPdfium(bytes, 4);
    expect([untouched.width, untouched.height]).toEqual([600, 400]);
    expect(untouched.at(0.02, 0.02)).toEqual([255, 0, 0]);
  });
  it("reports pages that are too small instead of breaking them", async () => {
    const { tooSmall } = await cropPages(source, [1], () => ({ top: 300, left: 0, right: 0, bottom: 290 }), signal, ignore);
    expect(tooSmall).toEqual([1]);
  });
});

describe("resize", () => {
  it("gives the exact size, upright, centred and not stretched", async () => {
    const bytes = await bytesOf(await resizePages(source, [1, 2, 3, 4], { width: 595.28, height: 841.89, orientation: "match", margin: 0 }, signal, ignore));
    for (const [index, turn] of TURNS.entries()) {
      const drawn = await drawWithPdfium(bytes, index + 1);
      expect([drawn.width, drawn.height]).toEqual(turn % 180 ? [842, 595] : [595, 842]);
      const scale = Math.min(595.28 / 400, 841.89 / 600);
      const [dx, dy] = turn % 180 ? [(842 - 600 * scale) / 2, (595 - 400 * scale) / 2] : [(595 - 400 * scale) / 2, (842 - 600 * scale) / 2];
      expect(drawn.at((dx + 10) / drawn.width, (dy + 10) / drawn.height)).toEqual([255, 0, 0]);
      expect(drawn.at((drawn.width - dx - 10) / drawn.width, (drawn.height - dy - 10) / drawn.height)).toEqual([0, 0, 255]);
      expect(await textOf(bytes, index + 1)).toBe(`Page ${index + 1}`);
    }
  });
  it("keeps content hidden by an earlier crop hidden, and moves links", async () => {
    const pdf = await PDFDocument.load(source);
    const page = pdf.getPage(0);
    page.setCropBox(50, 50, 300, 500);
    const link = pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: [50, 50, 150, 100], Border: [0, 0, 0] }));
    page.node.set(PDFName.of("Annots"), pdf.context.obj([link]));
    const bytes = await bytesOf(await resizePages(await pdf.save(), [1], { width: 600, height: 600, orientation: "match", margin: 50 }, signal, ignore));
    const drawn = await drawWithPdfium(bytes, 1);
    expect(strongestColor(drawn)).toBe(0);
    const [annotation] = await (await (await openWith(bytes)).getPage(1)).getAnnotations();
    // 500 points become 500, centred on 600.
    expect(annotation.rect.map(Math.round)).toEqual([150, 50, 250, 100]);
  });
});

async function makeForm() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([400, 500]);
  const second = pdf.addPage([400, 500]);
  second.setRotation(degrees(90));
  const form = pdf.getForm();
  const name = form.createTextField("person.fullName");
  name.addToPage(page, { x: 40, y: 420, width: 220, height: 24 });
  name.enableRequired();
  name.acroField.dict.set(PDFName.of("TU"), PDFString.of("Your full name"));
  form.createTextField("notes").addToPage(page, { x: 40, y: 300, width: 220, height: 80 });
  form.getTextField("notes").enableMultiline();
  form.createCheckBox("agree").addToPage(page, { x: 40, y: 260, width: 16, height: 16 });
  const radio = form.createRadioGroup("contact");
  radio.addOptionToPage("Email", page, { x: 40, y: 220, width: 16, height: 16 });
  radio.addOptionToPage("Post", page, { x: 80, y: 220, width: 16, height: 16 });
  const city = form.createDropdown("city");
  city.addOptions(["Leeds", "Cairo"]);
  city.addToPage(second, { x: 40, y: 180, width: 120, height: 24 });
  return pdf.save();
}

describe("forms", () => {
  it("reads labels, kinds, pages and rules", async () => {
    const details = await readForm(await makeForm());
    expect(details.fields.map(({ kind, label, page }) => [kind, label, page])).toEqual([["text", "Your full name", 1], ["multiline", "Notes", 1], ["check", "Agree", 1], ["radio", "Contact", 1], ["choice", "City", 2]]);
    expect(details.fields[0].required).toBe(true);
    expect(details.fields[3].options).toEqual(["Email", "Post"]);
    expect(details).toMatchObject({ unsupported: 0, xfa: false, signed: false });
    expect(tidyName("form1[0].firstName[0]")).toBe("First name");
  });

  const answers = { "person.fullName": "Sam Example", notes: "مرحبا بالعالم\nالسطر الثاني", agree: true, contact: "Post", city: "Cairo" };
  it("keeps answers, including Arabic, when the file is opened again", async () => {
    const { blob, missing } = await fillForm(await makeForm(), answers, false, signal, loadFonts);
    const bytes = await bytesOf(blob);
    expect(missing).toEqual([]);
    expect(Object.fromEntries((await readForm(bytes)).fields.map(({ name, value }) => [name, value]))).toEqual(answers);
    const drawn = await drawWithPdfium(bytes, 1, 2);
    const ink = (left: number, bottom: number, width: number, height: number) => {
      let dark = 0;
      for (let y = 500 - bottom - height + 3; y < 500 - bottom - 3; y += 0.5) for (let x = left + 3; x < left + width - 3; x += 0.5) if (drawn.at(x / 400, y / 500)[0] < 120) dark += 1;
      return dark;
    };
    expect(ink(40, 420, 220, 24)).toBeGreaterThan(50);
    expect(ink(40, 300, 220, 80)).toBeGreaterThan(50);
    expect(ink(40, 260, 16, 16)).toBeGreaterThan(5);
    // Arabic starts on the right.
    expect(ink(180, 300, 80, 80)).toBeGreaterThan(ink(40, 300, 80, 80));
  });
  it("flattens to page content with the same look", async () => {
    const filled = await bytesOf((await fillForm(await makeForm(), answers, false, signal, loadFonts)).blob);
    const flat = await bytesOf((await fillForm(await makeForm(), answers, true, signal, loadFonts)).blob);
    expect((await readForm(flat)).fields).toEqual([]);
    expect(await countInteractive(flat)).toMatchObject({ fields: 0 });
    expect(await textOf(flat)).toContain("Sam Example");
    for (const page of [1, 2]) {
      const [before, after] = [await drawWithPdfium(filled, page, 2), await drawWithPdfium(flat, page, 2)];
      let different = 0;
      before.data.forEach((value, at) => { if (Math.abs(value - after.data[at]) > 60) different += 1; });
      expect(different / before.data.length).toBeLessThan(0.002);
    }
  });
  it("flattens comments but keeps links, and says what it could not do", async () => {
    const pdf = await PDFDocument.load(source);
    const page = pdf.getPage(1);
    const look = pdf.context.register(pdf.context.stream("0 1 0 rg 0 0 10 10 re f", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 10, 10] }));
    const add = (values: Record<string, unknown>) => pdf.context.register(pdf.context.obj(values as never));
    page.node.set(PDFName.of("Annots"), pdf.context.obj([
      add({ Type: "Annot", Subtype: "Square", Rect: [200, 200, 300, 300], AP: { N: look } }),
      add({ Type: "Annot", Subtype: "Link", Rect: [10, 10, 60, 60] }),
      add({ Type: "Annot", Subtype: "Text", Rect: [60, 60, 80, 80], Contents: PDFString.of("No picture") }),
    ]));
    const { blob, ...result } = await flattenPdf(await pdf.save(), { fields: true, comments: true }, signal, ignore);
    expect(result).toEqual({ fields: 0, comments: 1, left: 1, signed: false });
    const bytes = await bytesOf(blob);
    expect((await (await (await openWith(bytes)).getPage(2)).getAnnotations()).map((item) => item.subtype)).toEqual(["Link", "Text"]);
    // The middle of the square, on a page turned by a quarter.
    expect((await drawWithPdfium(bytes, 2)).at(250 / 600, 250 / 400)).toEqual([0, 255, 0]);
  });
});

describe("form builder", () => {
  const field = (change: Partial<NewField>): NewField => ({ id: change.name ?? "x", kind: "text", name: "name", label: "", value: "", checked: false, required: false, page: 1, rect: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 }, ...change });
  it("makes fields that work, in the place people chose, on turned pages", async () => {
    const fields = [
      field({ name: "first", label: "First name", required: true, value: "سارة" }), field({ name: "ok", kind: "check", checked: true, page: 2 }),
      field({ name: "way", kind: "radio", value: "Phone", page: 3 }), field({ name: "way", id: "b", kind: "radio", value: "Text", checked: true, page: 3, rect: { x: 0.6, y: 0.1, width: 0.05, height: 0.05 } }),
    ];
    const bytes = await bytesOf(await buildForm(source, fields, signal, loadFonts));
    const made = (await readForm(bytes)).fields;
    expect(made.map(({ name, kind, label, value, page }) => [name, kind, label, value, page])).toEqual([["first", "text", "First name", "سارة", 1], ["ok", "check", "ok", true, 2], ["way", "radio", "Phone", "Text", 3]]);
    for (const [at, wanted] of [[0, fields[0]], [1, fields[1]], [2, fields[2]]] as const) {
      expect(made[at].places[0].rect.x).toBeCloseTo(wanted.rect.x, 1);
      expect(Math.abs(made[at].places[0].rect.y - wanted.rect.y)).toBeLessThan(0.06);
    }
    expect(await existingNames(bytes)).toEqual(["first", "ok", "way"]);
    // Still a working form after someone else fills it.
    const again = await fillForm(bytes, { first: "Lee" }, false, signal, loadFonts);
    expect((await readForm(await bytesOf(again.blob))).fields[0].value).toBe("Lee");
  });
  it("stops names that would clash", () => {
    expect(fieldProblem([field({ name: "" })], [])?.message).toMatch(/name/);
    expect(fieldProblem([field({ name: "a" }), field({ name: "a", id: "2" })], [])?.id).toBe("2");
    expect(fieldProblem([field({ name: "a" })], ["a"])?.message).toMatch(/already/);
    expect(fieldProblem([field({ name: "a.b" })], [])?.message).toMatch(/full stop/);
    expect(fieldProblem([field({ name: "r", kind: "radio", value: "1" }), field({ name: "r", id: "2", kind: "radio", value: "2" })], [])).toBeNull();
  });
});

describe("greyscale", () => {
  async function colourful() {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const page = pdf.addPage([300, 300]);
    const { context } = pdf;
    page.drawText("Red words", { x: 20, y: 270, size: 18, font, color: rgb(1, 0, 0) });
    const ramp = context.obj({ FunctionType: 2, Domain: [0, 1], C0: [1, 0, 0], C1: [0, 0, 1], N: 1 });
    const cmyk = context.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: [0, 1, 1, 0], N: 1 });
    const pixels = Uint8Array.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 0]);
    const picture = context.register(context.stream(pixels, { Type: "XObject", Subtype: "Image", Width: 2, Height: 2, BitsPerComponent: 8, ColorSpace: "DeviceRGB" }));
    const indexed = context.register(context.stream(Uint8Array.from([0, 1]), { Type: "XObject", Subtype: "Image", Width: 2, Height: 1, BitsPerComponent: 8, ColorSpace: ["Indexed", "DeviceRGB", 1, context.obj([]) && PDFString.of("\\377\\000\\000\\000\\377\\000")] as never }));
    const stamp = context.register(context.stream("1 0.5 0 rg 0 0 50 50 re f", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 50, 50], Resources: {} }));
    const profile = context.register(context.stream(new Uint8Array(4), { N: 3, Alternate: "DeviceRGB" }));
    page.node.set(PDFName.of("Resources"), context.obj({
      Font: { [font.name]: font.ref, ...Object.fromEntries((page.node.Resources()!.lookup(PDFName.of("Font")) as never as { entries(): Array<[PDFName, never]> }).entries().map(([key, value]) => [key.decodeText(), value])) },
      XObject: { Pic: picture, Idx: indexed, Stamp: stamp },
      ColorSpace: { Icc: ["ICCBased", profile], Spot: ["Separation", "Orange", "DeviceCMYK", cmyk] },
      Shading: { Blend: { ShadingType: 2, ColorSpace: "DeviceRGB", Coords: [0, 0, 100, 0], Function: ramp } },
    } as never));
    const code = "\n0 0 0 1 k 0 1 0 0 k 20 200 40 40 re f /Icc cs 0 0.6 0 sc 70 200 40 40 re f /Spot cs 1 scn 120 200 40 40 re f /DeviceRGB CS 0 0 1 SC 6 w 170 220 m 210 220 l S "
      + "q 40 0 0 40 20 140 cm /Pic Do Q q 40 0 0 40 70 140 cm /Idx Do Q q 1 0 0 1 120 140 cm /Stamp Do Q q 1 0 0 1 20 60 cm 0 0 100 40 re W n /Blend sh Q (rg 1 0 0 rg) pop\n".replace("(rg 1 0 0 rg) pop", "");
    const contents = page.node.Contents() as never as { push(value: unknown): void };
    contents.push(context.register(context.stream(code)));
    pdf.addPage([300, 300]).drawRectangle({ x: 0, y: 0, width: 300, height: 300, color: rgb(0, 0.5, 1) });
    return pdf.save();
  }
  it("removes every colour and keeps text as text", async () => {
    const before = await colourful();
    const start = await drawWithPdfium(before);
    expect(strongestColor(start)).toBeGreaterThan(200);
    const { blob, left } = await makeGray(before, [], signal, ignore);
    const bytes = await bytesOf(blob);
    expect(left).toBe(0);
    const drawn = await drawWithPdfium(bytes);
    expect(strongestColor(drawn)).toBeLessThanOrEqual(2);
    expect(strongestColor(await drawWithPdfium(bytes, 2))).toBeLessThanOrEqual(2);
    expect(await textOf(bytes)).toBe("Red words");
    // Each shape is still there, in a sensible grey.
    const gray = (x: number, y: number) => drawn.at(x / 300, 1 - y / 300)[0];
    for (const [x, y, low, high] of [[40, 220, 90, 125], [90, 220, 70, 110], [140, 220, 60, 100], [190, 220, 20, 40], [30, 170, 60, 90], [50, 170, 140, 160], [80, 160, 60, 90], [100, 160, 140, 160], [145, 165, 140, 160], [25, 80, 60, 90], [115, 80, 25, 45]]) {
      expect(gray(x, y), `${x},${y}`).toBeGreaterThanOrEqual(low);
      expect(gray(x, y), `${x},${y}`).toBeLessThanOrEqual(high);
    }
  });
  it("can change only some pages", async () => {
    const bytes = await bytesOf((await makeGray(await colourful(), [2], signal, ignore)).blob);
    expect(strongestColor(await drawWithPdfium(bytes, 1))).toBeGreaterThan(200);
    expect(strongestColor(await drawWithPdfium(bytes, 2))).toBeLessThanOrEqual(2);
  });
  it("does not mistake text or pictures for code", () => {
    const code = new TextEncoder().encode("(1 0 0 rg \\) ) Tj [(a) -3 <41>] TJ << /A [1 2] >> gs % 1 0 0 rg\nBI /W 1 /H 1 /CS /G ID \x01rg EI 0.5 g");
    expect([...readOperations(code)].map(({ operator, operands }) => [operator, operands.length])).toEqual([["Tj", 1], ["TJ", 1], ["gs", 1], ["BI", 6], ["g", 1]]);
  });
});

describe("attachments", () => {
  it("lists, adds, keeps and really removes files", async () => {
    const pdf = await PDFDocument.load(source);
    await pdf.attach(new TextEncoder().encode("KEEP-THIS"), "notes.txt", { mimeType: "text/plain", description: "Notes" });
    await pdf.attach(new TextEncoder().encode("SECRET-QZX-90817"), "دليل.csv", { mimeType: "text/csv" });
    const start = await pdf.save({ useObjectStreams: false });
    const listed = await readAttachments(await openWith(start) as never);
    expect(listed.map(({ name, description }) => [name, description])).toEqual([["notes.txt", "Notes"], ["دليل.csv", ""]]);
    expect(new TextDecoder().decode(listed[1].bytes)).toBe("SECRET-QZX-90817");
    const changed = await bytesOf(await changeAttachments(start, new Set([listed[0].id]), [{ name: "new file.bin", bytes: Uint8Array.from([1, 2, 3]), type: "" }, { name: "ملاحظة (1).txt", bytes: Uint8Array.from([4]), type: "text/plain" }]));
    const after = await readAttachments(await openWith(changed) as never);
    expect(after.map(({ name }) => name).sort()).toEqual(["new file.bin", "notes.txt", "ملاحظة (1).txt"]);
    expect([...after.find(({ name }) => name === "new file.bin")!.bytes]).toEqual([1, 2, 3]);
    const left = (await PDFDocument.load(changed)).context.enumerateIndirectObjects().filter(([, object]) => object.toString().includes("EmbeddedFile"));
    expect(left.filter(([, object]) => object.toString().includes("/Type /EmbeddedFile"))).toHaveLength(3);
  });
  it("makes names safe", () => {
    expect(attachmentName("../../etc/passwd", 0)).not.toMatch(/[/\\]/);
    expect(attachmentName("C:\\x\\report.PDF", 0)).toBe("report.PDF");
    expect(attachmentName("", 2)).toBe("attachment-3");
    expect([isRisky("setup.EXE"), isRisky("a.pdf")]).toEqual([true, false]);
  });
});

describe("blank pages, contact sheets and picture watermarks", () => {
  it("makes exact blank pages", async () => {
    const bytes = await bytesOf(await makeBlank({ width: 300, height: 200, pages: 3, color: "#ffeecc", pattern: "grid", spacing: 10 }, signal, ignore));
    expect((await openWith(bytes)).numPages).toBe(3);
    const drawn = await drawWithPdfium(bytes, 3);
    expect([drawn.width, drawn.height]).toEqual([300, 200]);
    expect(drawn.at(0.01, 0.01)).toEqual([255, 238, 204]);
  });
  it("puts chosen pages on a contact sheet with their own numbers", async () => {
    const { blob, sheets } = await arrangePages(source, { layout: "contact", paper: "a4", rightToLeft: false, border: true, contact: { columns: 3, rows: 4, gap: 10, labels: true, pages: [2, 4] } }, signal, ignore);
    expect(sheets).toBe(1);
    const text = await textOf(await bytesOf(blob));
    expect(text).toMatch(/Page 2.*2.*Page 4.*4/);
    expect(text).not.toContain("Page 1");
  });
  it("places a see-through picture upright on turned pages", async () => {
    // One green pixel, half see-through.
    const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNg+M/QAAADggGAWjR9awAAAABJRU5ErkJggg==", "base64"));
    const bytes = await bytesOf(await addImageWatermark(source, [1, 2, 3, 4], { png, share: 0.2, place: "top-right", opacity: 1, turn: 0 }, signal, ignore));
    for (const page of [1, 2, 3, 4]) {
      const drawn = await drawWithPdfium(bytes, page);
      const [r, g, b] = drawn.at(1 - 40 / drawn.width, 40 / drawn.height);
      expect(g).toBeGreaterThan(Math.max(r, b) + 30);
      expect(r).toBeGreaterThan(60);
      expect(drawn.at(0.02, 0.02)).toEqual([255, 0, 0]);
    }
  });
});
