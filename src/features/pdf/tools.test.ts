// Runs each PDF tool and reads the new file back. Compress and Images to PDF
// need a browser, so they are covered by scripts/qa/pdf-center.mjs.
import { readFileSync } from "node:fs";
import { decodePDFRawStream, degrees, PDFDocument, PDFName, PDFRawStream, rgb, StandardFonts } from "pdf-lib";
import { getDocument, Util } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import { addPageNumbers, pageLabel, type NumberOptions } from "@/app/tools/pdf-page-numbers/addPageNumbers";
import { saveDetails } from "@/app/tools/pdf-metadata/metadata";
import { arrangePages, sheetOrder } from "@/app/tools/pdf-n-up/arrangePages";
import { extractText } from "@/app/tools/pdf-to-text/extractText";
import { missingPages, pageGroups, splitPdf } from "@/app/tools/split-pdf/engine";
import { cleanText, textProblems, textToPdf } from "@/app/tools/text-to-pdf/engine";
import { addWatermark, watermarkProblems } from "@/app/tools/watermark-pdf/addWatermark";
import { createFonts, FONT_FILES, type LoadedFonts } from "./textFonts";

let fonts: LoadedFonts;
let mixed: Uint8Array;
const loadFonts = async () => fonts;
const signal = new AbortController().signal;
const ignore = () => {};
const SIZES = [{ size: [420, 540], rotate: 0 }, { size: [600, 300], rotate: 90 }, { size: [400, 600], rotate: 180 }, { size: [612, 792], rotate: 270 }] as const;

async function makePdf(pages: ReadonlyArray<{ size: readonly [number, number]; rotate: number }>) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pages.forEach(({ size, rotate }, index) => {
    const page = pdf.addPage([size[0], size[1]]);
    page.drawText(`Body ${index + 1}`, { x: size[0] / 2 - 20, y: size[1] / 2, size: 12, font });
    page.setRotation(degrees(rotate));
  });
  return pdf.save();
}

const openWith = async (blob: Blob | Uint8Array) => getDocument({ data: new Uint8Array(blob instanceof Blob ? await blob.arrayBuffer() : blob), verbosity: 0 }).promise;

/** Text as shown: position from the visible top left, and its turn on screen. */
async function shown(blob: Blob | Uint8Array) {
  const pdf = await openWith(blob);
  return Promise.all(Array.from({ length: pdf.numPages }, async (_, index) => {
    const page = await pdf.getPage(index + 1);
    const view = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    return {
      width: Math.round(view.width), height: Math.round(view.height),
      items: items.flatMap((item) => {
        if (!("str" in item) || !item.str.trim()) return [];
        const [a, b, , , x, y] = Util.transform(view.transform, item.transform);
        return [{ text: item.str, x, y, turn: Math.round(-Math.atan2(b, a) * 180 / Math.PI) || 0, size: Math.hypot(a, b) }];
      }),
    };
  }));
}

beforeAll(async () => {
  const read = (url: string) => new Uint8Array(readFileSync(`public${url}`));
  fonts = await createFonts({ latin: read(FONT_FILES.latin), arabic: read(FONT_FILES.arabic) });
  mixed = await makePdf(SIZES);
});

describe("split", () => {
  it("reads ranges, equal parts and single pages", () => {
    expect(pageGroups("ranges", "1-2, 4", 4)).toEqual([[1, 2], [4]]);
    expect(missingPages([[1, 2], [4]], 4)).toEqual([3]);
    expect(pageGroups("every", "3", 7)).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
    expect(pageGroups("single", "", 3)).toEqual([[1], [2], [3]]);
    for (const [mode, value] of [["ranges", ""], ["ranges", "1,,2"], ["ranges", "5"], ["every", "0"], ["every", "4"], ["every", "1.5"]] as const) expect(pageGroups(mode, value, 4)).toBeNull();
  });
  it("puts every page in the right file", async () => {
    const files = await splitPdf(mixed, [[1, 2], [4], [4]], "دليل", signal, ignore);
    expect(files.map((file) => file.name)).toEqual(["دليل-pages-1-2.pdf", "دليل-page-4.pdf", "دليل-page-4-3.pdf"]);
    const [first, second] = await Promise.all(files.map((file) => shown(file.blob)));
    expect(first.map((page) => page.items[0].text)).toEqual(["Body 1", "Body 2"]);
    expect(first.map((page) => [page.width, page.height])).toEqual([[420, 540], [300, 600]]);
    expect(second[0].items[0].text).toBe("Body 4");
  });
  it("stops when cancelled", async () => {
    const controller = new AbortController();
    await expect(splitPdf(mixed, [[1], [2], [3]], "a", controller.signal, () => controller.abort())).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("page numbers", () => {
  const options: NumberOptions = { place: "bottom-right", style: "of-total", digits: "western", start: 5, skipFirst: false, size: 12 };
  it("puts upright numbers in the same visible place on turned pages", async () => {
    const pages = await shown(await addPageNumbers(mixed, options, signal, ignore, loadFonts));
    pages.forEach((page, index) => {
      const number = page.items.find((item) => item.text.includes("/"))!;
      expect(number.text).toBe(`${index + 5} / 8`);
      expect(number.turn).toBe(0);
      expect(number.size).toBeCloseTo(12, 1);
      expect(page.width - number.x).toBeGreaterThan(28);
      expect(page.width - number.x).toBeLessThan(80);
      expect(page.height - number.y).toBeGreaterThan(15);
      expect(page.height - number.y).toBeLessThan(40);
      expect(page.items.some((item) => item.text === `Body ${index + 1}`)).toBe(true);
    });
  });
  it("can skip the first page and use Arabic digits", async () => {
    const pages = await shown(await addPageNumbers(mixed, { ...options, style: "number", digits: "arabic", start: 1, skipFirst: true }, signal, ignore, loadFonts));
    expect(pages.map((page) => page.items.length)).toEqual([1, 2, 2, 2]);
    expect(pages[1].items.at(-1)!.text).toBe("١");
    expect(pageLabel(12, 30, { style: "of-total", digits: "arabic" })).toBe("١٢ / ٣٠");
  });
});

describe("watermark", () => {
  it("is centred, turned the same way on every page and inside the page", async () => {
    const pages = await shown(await addWatermark(mixed, [1, 2, 4], { text: "DRAFT", angle: "diagonal", color: "#b3261e", opacity: 0.2 }, signal, ignore, loadFonts));
    expect(pages[2].items).toHaveLength(1);
    for (const at of [0, 1, 3]) {
      const mark = pages[at].items.find((item) => item.text === "DRAFT")!;
      const { width, height } = pages[at];
      expect(mark.turn).toBe(Math.round(Math.atan2(height, width) * 180 / Math.PI));
      expect(mark.x).toBeGreaterThan(0);
      expect(mark.x).toBeLessThan(width / 2);
      expect(mark.y).toBeGreaterThan(height / 2);
      expect(mark.y).toBeLessThan(height);
    }
  });
  it("writes Arabic as text and reports characters it cannot draw", async () => {
    const [page] = await shown(await addWatermark(mixed, [1], { text: "سري للغاية", angle: "straight", color: "#121826", opacity: 0.2 }, signal, ignore, loadFonts));
    expect(page.items.map((item) => item.text).join("")).toContain("سري");
    expect(await watermarkProblems("OK 🙂 漢", loadFonts)).toEqual(["🙂", "漢"]);
  });
});

describe("document details", () => {
  const MARKER = "SECRET-QZX-90817";
  /** Looks through every object, however the text is stored. */
  async function contains(bytes: Uint8Array) {
    const hex = (wide: boolean) => [...MARKER].map((char) => char.charCodeAt(0).toString(16).padStart(wide ? 4 : 2, "0")).join("").toUpperCase();
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const parts = [Buffer.from(bytes).toString("latin1")];
    for (const [, object] of pdf.context.enumerateIndirectObjects()) {
      parts.push(object.toString());
      if (object instanceof PDFRawStream) parts.push(Buffer.from(decodePDFRawStream(object).decode()).toString("latin1"));
    }
    const all = parts.join("\n");
    return [MARKER, hex(false), hex(true)].some((pattern) => all.includes(pattern) || all.toUpperCase().includes(pattern));
  }
  async function marked() {
    const pdf = await PDFDocument.load(mixed);
    pdf.setTitle("Old title");
    pdf.setAuthor(MARKER);
    pdf.setProducer(MARKER);
    const xmp = pdf.context.register(pdf.context.flateStream(`<x>${MARKER}</x>`, { Type: "Metadata", Subtype: "XML" }));
    pdf.catalog.set(PDFName.of("Metadata"), xmp);
    pdf.getPage(0).node.set(PDFName.of("PieceInfo"), pdf.context.obj({ App: { Private: PDFName.of(MARKER) } }));
    pdf.getPage(1).node.set(PDFName.of("Metadata"), pdf.context.register(pdf.context.flateStream(MARKER, { Type: "Metadata" })));
    return pdf.save();
  }
  it("removes every copy from the file, not only the link to it", async () => {
    const source = await marked();
    expect(await contains(source)).toBe(true);
    const cleaned = new Uint8Array(await (await saveDetails(source, {})).arrayBuffer());
    expect(await contains(cleaned)).toBe(false);
    const { info, metadata } = await (await openWith(cleaned)).getMetadata() as { info: Record<string, unknown>; metadata: unknown };
    expect([info.Title, info.Author, info.Producer, info.CreationDate, metadata]).toEqual([undefined, undefined, undefined, undefined, null]);
    expect((await shown(cleaned)).map((page) => page.items[0].text)).toEqual(["Body 1", "Body 2", "Body 3", "Body 4"]);
  });
  it("saves new details, including Arabic", async () => {
    const saved = await saveDetails(await marked(), { title: " دليل الحديقة ", author: "Sample Author", subject: "", keywords: "garden, tools" });
    expect(await contains(new Uint8Array(await saved.arrayBuffer()))).toBe(false);
    const { info } = await (await openWith(saved)).getMetadata() as { info: Record<string, unknown> };
    expect(info).toMatchObject({ Title: "دليل الحديقة", Author: "Sample Author", Keywords: "garden, tools" });
    expect(info.Subject).toBeUndefined();
  });
});

describe("PDF to text and text to PDF", () => {
  it("reads back what was written, in both directions", async () => {
    const text = "Garden handbook\n\nThe gate opens at nine.\nدليل حديقة الحي\nيفتح المتطوعون بوابة الحديقة صباح كل يوم.";
    const { blob, pages } = await textToPdf(text, { page: "a4", size: 12 }, signal, ignore, loadFonts);
    expect(pages).toBe(1);
    const result = await extractText(await openWith(blob) as never, [1], false, signal, ignore);
    expect(result.text.replace(/\s+/g, " ").trim()).toBe(text.replace(/\s+/g, " "));
    const [page] = await shown(blob);
    // Right-to-left lines sit against the right margin.
    expect(page.items.find((item) => item.text.startsWith("Garden"))!.x).toBeCloseTo(56, 0);
    expect(Math.max(...page.items.map((item) => item.x))).toBeGreaterThan(300);
  });
  it("continues on new pages, keeps every line and breaks long words", async () => {
    const lines = Array.from({ length: 130 }, (_, index) => `Line ${index + 1}`);
    const { blob, pages } = await textToPdf([...lines, "x".repeat(400)].join("\n"), { page: "letter", size: 12 }, signal, ignore, loadFonts);
    expect(pages).toBe(4);
    const all = await shown(blob);
    const words = all.flatMap((page) => page.items.map((item) => item.text));
    expect(words.filter((word) => word.startsWith("Line"))).toEqual(lines);
    expect(words.filter((word) => word.startsWith("x")).join("")).toHaveLength(400);
    for (const page of all) for (const item of page.items) {
      expect(item.y).toBeGreaterThan(50);
      expect(item.y).toBeLessThan(792 - 50);
    }
  });
  it("cleans line endings and reports characters it cannot write", async () => {
    expect(cleanText("\uFEFFa\r\nb\rc\td\u0000")).toBe("a\nb\nc    d");
    expect(await textProblems("a 😀\n漢", loadFonts)).toEqual(["😀", "漢"]);
  });
  it("says when there is no text", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage().drawRectangle({ width: 50, height: 50, color: rgb(1, 0, 0) });
    await expect(extractText(await openWith(await pdf.save()) as never, [1], true, signal, ignore)).rejects.toMatchObject({ code: "no-text" });
  });
});

describe("pages per sheet", () => {
  it("orders pages for reading and for folding", () => {
    expect(sheetOrder(5, "2", false)).toEqual([[1, 2], [3, 4], [5, null]]);
    expect(sheetOrder(5, "4", true)).toEqual([[2, 1, 4, 3], [null, 5, null, null]]);
    expect(sheetOrder(8, "booklet", false)).toEqual([[8, 1], [2, 7], [6, 3], [4, 5]]);
    expect(sheetOrder(6, "booklet", false)).toEqual([[null, 1], [2, null], [6, 3], [4, 5]]);
    expect(sheetOrder(4, "booklet", true)).toEqual([[1, 4], [3, 2]]);
  });
  it("keeps turned pages upright and in place", async () => {
    const { blob, sheets } = await arrangePages(mixed, { layout: "4", paper: "a4", rightToLeft: false, border: true }, signal, ignore);
    expect(sheets).toBe(1);
    const source = await shown(mixed);
    const [sheet] = await shown(blob);
    expect(sheet.items).toHaveLength(4);
    for (const [index, column, row] of [[0, 0, 0], [1, 1, 0], [2, 0, 1], [3, 1, 1]]) {
      const item = sheet.items.find((entry) => entry.text === `Body ${index + 1}`)!;
      expect(item.turn).toBe(source[index].items[0].turn);
      expect(Math.floor(item.x / (sheet.width / 2))).toBe(column);
      expect(Math.floor(item.y / (sheet.height / 2))).toBe(row);
    }
  });
});
