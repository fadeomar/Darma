import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PageMark, TextAlign } from "@/features/pdf/page/pageMarks";
import { createOrganizedPdf } from "./pdfPages";
import { createFonts, FONT_FILES, type LoadedFonts } from "@/features/pdf/textFonts";
import { shapeText, unsupportedCharacters } from "@/features/pdf/textLayout";

let loaded: LoadedFonts;

beforeAll(async () => {
  const read = (url: string) => new Uint8Array(readFileSync(`public${url}`));
  loaded = await createFonts({ latin: read(FONT_FILES.latin), arabic: read(FONT_FILES.arabic) });
});

async function exportText(text: string, options: { align?: TextAlign; rotation?: number } = {}) {
  const source = await PDFDocument.create();
  source.addPage([600, 800]).drawText("Original page text", { x: 40, y: 40, size: 12 });
  const style = { text, fontSize: 18, color: "#121826", align: options.align ?? "left" };
  const shaped = shapeText(loaded.fonts, style, 540);
  const mark: PageMark = {
    id: "t", kind: "text", ...style, png: "", label: text, shaped, angle: 0, box: [0, 0, 600, 800],
    rect: { x: 0.05, y: 0.05, width: shaped.width / 600, height: shaped.height / 800 },
  };
  const bytes = await createOrganizedPdf(
    [{ id: "p", sourceId: "s", index: 0, rotation: options.rotation ?? 0, marks: [mark] }],
    new Map([["s", source]]),
    async () => loaded,
  );
  const size = bytes.length;
  const pdf = await getDocument({ data: bytes, useSystemFonts: false }).promise;
  const content = await (await pdf.getPage(1)).getTextContent();
  const lines = content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("");
  await pdf.loadingTask.destroy();
  return { lines, size, shaped, bytes };
}

const normal = (value: string) => value.replace(/[ \t]+/g, " ").trim();

describe("real text in the exported PDF", () => {
  it.each([
    ["English with ligatures", "Office staff: final (draft) - 2026"],
    ["Arabic", "مدفوع بالكامل"],
    ["every Arabic letter", "أبجد هوز حطي كلمن سعفص قرشت ثخذ ضظغ"],
    ["letters with marks and lam-alef", "السَّلامُ عليكم، لا بأس"],
    ["Arabic with English and digits", "الفاتورة رقم 123 مدفوعة"],
    ["English with Arabic", "Paid مدفوع today"],
    ["brackets in Arabic", "مدفوع (كامل)"],
    ["accented Latin", "Café, naïve, Zoë"],
  ])("extracts %s as typed", async (_name, text) => {
    const { lines } = await exportText(text);
    expect(normal(lines.replace("Original page text", ""))).toBe(text);
  });

  it("keeps lines in order and the original page text", async () => {
    const { lines } = await exportText("First line\nالسطر الثاني\nThird line", { align: "center", rotation: 90 });
    expect(lines).toContain("Original page text");
    const order = ["First line", "السطر الثاني", "Third line"].map((line) => lines.indexOf(line));
    expect(order.every((at, index) => at >= 0 && (index === 0 || at > order[index - 1]))).toBe(true);
  });

  it("keeps marks on duplicated, moved and rotated pages", async () => {
    const source = await PDFDocument.create();
    source.addPage([600, 800]);
    source.addPage([600, 800]).drawText("Second page", { x: 40, y: 40, size: 12 });
    const style = { text: "Approved مدفوع", fontSize: 18, color: "#121826", align: "left" as TextAlign };
    const shaped = shapeText(loaded.fonts, style, 540);
    const mark: PageMark = {
      id: "t", kind: "text", ...style, png: "", label: style.text, shaped, angle: 0, box: [0, 0, 600, 800],
      rect: { x: 0.1, y: 0.1, width: shaped.width / 600, height: shaped.height / 800 },
    };
    const marked = { id: "a", sourceId: "s", index: 0, rotation: 0, marks: [mark] };
    const bytes = await createOrganizedPdf(
      [{ id: "b", sourceId: "s", index: 1, rotation: 0 }, marked, { ...marked, id: "copy", rotation: 270 }],
      new Map([["s", source]]),
      async () => loaded,
    );
    const pdf = await getDocument({ data: bytes, useSystemFonts: false }).promise;
    const pages = await Promise.all([1, 2, 3].map(async (number) => {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      return { rotate: page.rotate, text: content.items.map((item) => ("str" in item ? item.str : "")).join("") };
    }));
    await pdf.loadingTask.destroy();
    expect(pages.map((page) => page.rotate)).toEqual([0, 0, 270]);
    expect(pages[0].text).not.toContain("Approved");
    expect(normal(pages[1].text)).toBe(style.text);
    expect(normal(pages[2].text)).toBe(style.text);
  });

  it("keeps a mark on one copy of a duplicated page off the other copy", async () => {
    const draft = await PDFDocument.create();
    draft.addPage([600, 800]).drawText("Page body", { x: 40, y: 40, size: 12 });
    // Saved by pdf-lib, the page keeps its content streams in an array.
    const source = await PDFDocument.load(await draft.save());
    const style = { text: "Only here", fontSize: 18, color: "#121826", align: "left" as TextAlign };
    const shaped = shapeText(loaded.fonts, style, 540);
    const mark: PageMark = {
      id: "t", kind: "text", ...style, png: "", label: style.text, shaped, angle: 0, box: [0, 0, 600, 800],
      rect: { x: 0.1, y: 0.1, width: shaped.width / 600, height: shaped.height / 800 },
    };
    const page = { sourceId: "s", index: 0, rotation: 0 };
    const bytes = await createOrganizedPdf(
      [{ ...page, id: "a", marks: [mark] }, { ...page, id: "copy" }],
      new Map([["s", source]]),
      async () => loaded,
    );
    const pdf = await getDocument({ data: bytes, useSystemFonts: false }).promise;
    const texts = await Promise.all([1, 2].map(async (number) => {
      const content = await (await pdf.getPage(number)).getTextContent();
      return content.items.map((item) => ("str" in item ? item.str : "")).join("");
    }));
    await pdf.loadingTask.destroy();
    expect(texts[0]).toContain("Only here");
    expect(texts[1]).toBe("Page body");
  });

  it("embeds only the glyphs it uses", async () => {
    const { size } = await exportText("Small مدفوع");
    expect(size).toBeLessThan(40_000);
  });

  it("aligns lines inside the block", () => {
    const style = { text: "a\nlonger line", fontSize: 20, color: "#000000" };
    const x = (align: TextAlign) => shapeText(loaded.fonts, { ...style, align }, 500).glyphs[0].x;
    expect(x("left")).toBeLessThan(x("center"));
    expect(x("center")).toBeLessThan(x("right"));
  });

  it("reports characters the bundled fonts cannot draw", () => {
    expect(unsupportedCharacters(loaded.fonts, "Hello مرحبا\n123")).toEqual([]);
    expect(unsupportedCharacters(loaded.fonts, "ok 😀 中")).toEqual(["😀", "中"]);
  });
});
