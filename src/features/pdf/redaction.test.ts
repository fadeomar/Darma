// Redaction must remove, not hide. Each case puts a marker somewhere a file can
// keep text, then searches the finished file with two engines and by hand.
import { readFileSync } from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { PDFDocument, PDFHexString, PDFName, PDFString, StandardFonts, decodePDFRawStream, PDFRawStream, degrees } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { init } from "@embedpdf/pdfium";
import { describe, expect, it } from "vitest";
import { everythingIn, redactPdf, type Area, type RedactEngines, type RedactMethod } from "@/app/tools/redact-pdf/engine";
import { redact } from "../../../scripts/pdfjs/workers/redact.js";
import { drawWithPdfium } from "./testPdfium";

const MARKER = "SECRET-QZX-90817";
const signal = new AbortController().signal;
const wasm = readFileSync("node_modules/@embedpdf/pdfium/dist/pdfium.wasm");
const open = async (bytes: Uint8Array) => { const task = getDocument({ data: bytes.slice(), verbosity: 0 }); return { document: await task.promise as never, close: () => void task.destroy() }; };
const engines: RedactEngines = {
  removeContent: async (input, areas) => redact(await init({ wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) as ArrayBuffer }), input, areas),
  open,
  async picture(document, number, areas) {
    const page = await document.getPage(number);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
    await page.render({ canvas: canvas as never, viewport }).promise;
    const context = canvas.getContext("2d");
    for (const { rect } of areas) context.fillRect(rect.x * canvas.width, rect.y * canvas.height, rect.width * canvas.width, rect.height * canvas.height);
    return new Uint8Array(await canvas.encode("jpeg", 85));
  },
};
/** The marker is written at (50, 700) on a page of 400 by 800. */
const AREA: Area = { page: 1, rect: { x: 0.1, y: 1 - 720 / 800, width: 0.6, height: 30 / 800 } };

async function make(change: (pdf: PDFDocument, page: ReturnType<PDFDocument["addPage"]>) => unknown = () => {}, text = MARKER) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([400, 800]);
  if (text) page.drawText(text, { x: 50, y: 700, size: 14, font });
  page.drawText("Public line stays", { x: 50, y: 650, size: 14, font });
  pdf.addPage([400, 800]).drawText("Second page", { x: 50, y: 700, size: 14, font });
  await change(pdf, page);
  return pdf.save({ updateFieldAppearances: false });
}

/** Looks for the marker in raw bytes, in every unpacked part, and as separate letters. */
async function leaks(bytes: Uint8Array, marker = MARKER) {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const parts = [Buffer.from(bytes).toString("latin1"), everythingIn(await import("pdf-lib"), pdf)];
  for (const [, object] of pdf.context.enumerateIndirectObjects()) {
    parts.push(object.toString());
    if (object instanceof PDFRawStream) try { parts.push(Buffer.from(decodePDFRawStream(object).decode()).toString("latin1")); } catch { /* a picture */ }
  }
  const hex = (width: number) => [...marker].map((char) => char.charCodeAt(0).toString(16).padStart(width, "0")).join("").toUpperCase();
  const all = parts.join("\n");
  return [marker, hex(2), hex(4)].filter((form) => all.includes(form) || all.toUpperCase().includes(form.toUpperCase()));
}
async function pageText(bytes: Uint8Array, number = 1) {
  const { document } = await open(bytes) as { document: Awaited<ReturnType<typeof getDocument>["promise"]> };
  return (await (await document.getPage(number)).getTextContent()).items.map((item) => "str" in item ? item.str : "").join(" ");
}
async function run(bytes: Uint8Array, areas = [AREA], method: RedactMethod = "text") {
  const result = await redactPdf(bytes, areas, method, engines, signal, () => {});
  return { ...result, bytes: new Uint8Array(await result.blob.arrayBuffer()) };
}

describe("redaction", () => {
  it("removes text and keeps the rest as text", async () => {
    const result = await run(await make());
    expect(await leaks(result.bytes)).toEqual([]);
    expect(result).toMatchObject({ pictures: [], elsewhere: [], layers: false });
    expect(await pageText(result.bytes)).toContain("Public line stays");
    expect(await pageText(result.bytes, 2)).toContain("Second page");
    expect((await drawWithPdfium(result.bytes)).at(0.3, 1 - 706 / 800)).toEqual([0, 0, 0]);
  });
  it("can turn the page into a picture instead", async () => {
    const result = await run(await make(), [AREA], "picture");
    expect(result.pictures).toEqual([1]);
    expect(await leaks(result.bytes)).toEqual([]);
    expect(await pageText(result.bytes)).toBe("");
    expect(await pageText(result.bytes, 2)).toContain("Second page");
    expect((await drawWithPdfium(result.bytes)).at(0.3, 1 - 706 / 800)[0]).toBeLessThan(10);
  });
  it("works on turned pages", async () => {
    const source = await make((_, page) => page.setRotation(degrees(90)));
    // The same place, seen after a quarter turn clockwise.
    const area: Area = { page: 1, rect: { x: 690 / 800, y: 0.1, width: 30 / 800, height: 0.6 } };
    const result = await run(source, [area]);
    expect(await leaks(result.bytes)).toEqual([]);
    expect(await pageText(result.bytes)).toContain("Public line stays");
  });

  const hiding: Record<string, (pdf: PDFDocument, page: ReturnType<PDFDocument["addPage"]>) => unknown> = {
    "the document details": (pdf) => { pdf.setTitle(MARKER); pdf.setAuthor(MARKER); },
    "XMP details": (pdf) => pdf.catalog.set(PDFName.of("Metadata"), pdf.context.register(pdf.context.flateStream(`<x>${MARKER}</x>`))),
    "an attached file": (pdf) => pdf.attach(new TextEncoder().encode(MARKER), "a.txt"),
    "a comment": (pdf, page) => page.node.set(PDFName.of("Annots"), pdf.context.obj([pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Text", Rect: [10, 10, 30, 30], Contents: PDFHexString.fromText(MARKER) }))])),
    "a link": (pdf, page) => page.node.set(PDFName.of("Annots"), pdf.context.obj([pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: [10, 10, 30, 30], A: { S: "URI", URI: PDFString.of(`https://example.org/${MARKER}`) } }))])),
    "a bookmark": (pdf) => pdf.catalog.set(PDFName.of("Outlines"), pdf.context.register(pdf.context.obj({ First: pdf.context.register(pdf.context.obj({ Title: PDFString.of(MARKER) })) }))),
    "a script": (pdf) => pdf.addJavaScript("a", `app.alert("${MARKER}")`),
    "private program data": (pdf, page) => page.node.set(PDFName.of("PieceInfo"), pdf.context.obj({ App: { Private: PDFString.of(MARKER) } })),
    "a page preview": (pdf, page) => page.node.set(PDFName.of("Thumb"), pdf.context.register(pdf.context.flateStream(MARKER))),
    "a description for screen readers": (pdf, page) => (page.node.normalizedEntries().Contents as unknown as { push(item: unknown): void }).push(pdf.context.register(pdf.context.flateStream(`/Span <</ActualText (${MARKER}) >> BDC 0 0 1 1 re f EMC`))),
    "the structure tree": (pdf) => pdf.catalog.set(PDFName.of("StructTreeRoot"), pdf.context.register(pdf.context.obj({ Type: "StructTreeRoot", K: pdf.context.register(pdf.context.obj({ S: "P", Alt: PDFString.of(MARKER) })) }))),
    "a form answer under the area": (pdf) => { const field = pdf.getForm().createTextField("a"); field.setText(MARKER); field.addToPage(pdf.getPage(0), { x: 50, y: 692, width: 200, height: 22 }); field.updateAppearances(pdf.getForm().getDefaultFont()); },
    "a form answer nobody can see": (pdf) => { const field = pdf.getForm().createTextField("b"); field.setText(MARKER); field.addToPage(pdf.getPage(0), { x: 50, y: 100, width: 200, height: 22, hidden: true }); field.updateAppearances(pdf.getForm().getDefaultFont()); },
  };
  it.each(Object.keys(hiding))("leaves nothing in %s", async (place) => {
    const source = await make(hiding[place]);
    expect((await leaks(source)).length).toBeGreaterThan(0);
    expect(await leaks((await run(source)).bytes)).toEqual([]);
  });

  it("removes text split into pieces, inside a stamp, and in an earlier version", async () => {
    const pieces = await make((pdf, page) => { (page.node.normalizedEntries().Contents as unknown as { push(item: unknown): void }).push(pdf.context.register(pdf.context.flateStream("BT /Split 14 Tf 50 700 Td [(SEC) -20 (RET-Q) 10 (ZX-90) (817)] TJ ET")));
      page.node.setFontDictionary(PDFName.of("Split"), pdf.context.register(pdf.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "Helvetica" }))); }, "");
    expect((await pageText(pieces)).replace(/\s/g, "")).toContain(MARKER);
    const first = await run(pieces);
    expect(await leaks(first.bytes)).toEqual([]);
    expect((await pageText(first.bytes)).replace(/\s/g, "")).not.toMatch(/SEC|817/);

    const stamped = await PDFDocument.create();
    const [stamp] = await stamped.embedPdf(await make(), [0]);
    stamped.addPage([400, 800]).drawPage(stamp);
    const second = await run(await stamped.save());
    expect(await leaks(second.bytes)).toEqual([]);

    const old = Buffer.from(await make());
    const update = Buffer.concat([old, Buffer.from(`\n% ${MARKER} earlier version\n`)]);
    expect(await leaks((await run(update)).bytes)).toEqual([]);
  });
  it("turns every page into a picture when the file has layers", async () => {
    const source = await make((pdf) => {
      const layer = pdf.context.register(pdf.context.obj({ Type: "OCG", Name: PDFString.of("Hidden") }));
      pdf.catalog.set(PDFName.of("OCProperties"), pdf.context.obj({ OCGs: [layer], D: { OFF: [layer] } }));
    });
    const result = await run(source);
    expect(result).toMatchObject({ layers: true, pictures: [1, 2] });
    expect(await leaks(result.bytes)).toEqual([]);
  });
  it("says when the same words are on another page", async () => {
    const source = await make(async (pdf) => pdf.getPage(1).drawText(MARKER, { x: 50, y: 300, size: 12, font: await pdf.embedFont(StandardFonts.Helvetica) }));
    expect((await run(source)).elsewhere).toEqual([2]);
  });
  it("removes only the covered part of a line", async () => {
    const source = await make(undefined, "Name: Alexander paid today");
    const width = (await (async () => { const pdf = await PDFDocument.create(); return pdf.embedFont(StandardFonts.Helvetica); })());
    const [from, to] = [width.widthOfTextAtSize("Name: ", 14), width.widthOfTextAtSize("Name: Alexander", 14)];
    const result = await run(source, [{ page: 1, rect: { x: (50 + from - 1) / 400, y: AREA.rect.y, width: (to - from + 2) / 400, height: AREA.rect.height } }]);
    expect(await leaks(result.bytes, "Alexander")).toEqual([]);
    const text = await pageText(result.bytes);
    expect(text).toContain("Name:");
    expect(text).toContain("paid today");
  });
  it("never hands over a file when removal did not work", async () => {
    const broken: RedactEngines = { ...engines, removeContent: async (input) => input };
    // Text is still there, so the page becomes a picture.
    const result = await redactPdf(await make(), [AREA], "text", broken, signal, () => {});
    expect(result.pictures).toEqual([1]);
    expect(await leaks(new Uint8Array(await result.blob.arrayBuffer()))).toEqual([]);
    await expect(redactPdf(await make(), [AREA], "text", { ...engines, removeContent: async () => { throw new Error("no"); } }, signal, () => {})).rejects.toThrow();
  });
});
