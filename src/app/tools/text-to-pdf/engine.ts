import { breathe, pdfBlob } from "@/features/pdf/editPdf";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";
import { shapeText, textDirection, unsupportedCharacters, type ShapedText, type TextFonts } from "@/features/pdf/textLayout";
import { createTextWriter } from "@/features/pdf/textPdf";

export const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792] } as const;
export type TextPdfOptions = { page: keyof typeof PAGE_SIZES; size: number };
export const MAX_CHARACTERS = 100_000;
const MARGIN = 56;

/** Tabs and other line endings become things the page can show. */
export function cleanText(text: string) {
  return text.replace(/^\uFEFF/, "").replace(/\r\n?|\u2028|\u2029/g, "\n").replace(/\f/g, "\n").replace(/\t/g, "    ").replace(/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/g, "");
}

export async function textProblems(text: string, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  return unsupportedCharacters((await loadFonts()).fonts, text);
}

/** Cuts words, such as long addresses, that are wider than the page. */
export function breakLongWords(fonts: TextFonts, paragraph: string, size: number, width: number) {
  const fits = (word: string) => shapeText(fonts, { text: word, fontSize: size, align: "left", color: "" }, Infinity).width - size * 0.4 <= width;
  const cut = (word: string): string[] => {
    const characters = Array.from(word);
    if (characters.length < 2 || fits(word)) return [word];
    const middle = Math.ceil(characters.length / 2);
    return [...cut(characters.slice(0, middle).join("")), ...cut(characters.slice(middle).join(""))];
  };
  // Most words are short enough not to measure.
  return paragraph.split(" ").flatMap((word) => word.length * size < width ? [word] : cut(word)).join(" ");
}

export function takeLines(shaped: ShapedText, from: number, to: number, lineHeight: number): ShapedText {
  return {
    width: shaped.width,
    height: (to - from) * lineHeight,
    glyphs: shaped.glyphs.filter(({ line }) => line >= from && line < to).map((glyph) => ({ ...glyph, line: glyph.line - from, y: glyph.y - from * lineHeight })),
  };
}

export async function textToPdf(source: string, { page: pageSize, size }: TextPdfOptions, signal: AbortSignal, onProgress: (done: number, total: number) => void, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  const [{ PDFDocument }, loaded] = await Promise.all([import("pdf-lib"), loadFonts()]);
  const pdf = await PDFDocument.create();
  const writer = createTextWriter(pdf, loaded);
  const [width, height] = PAGE_SIZES[pageSize];
  const room = width - MARGIN * 2;
  const lineHeight = size * 1.4;
  const perPage = Math.floor((height - MARGIN * 2) / lineHeight);
  let page = pdf.addPage([width, height]);
  let used = 0;
  const paragraphs = source.split("\n");
  let paused = performance.now();
  for (const [index, paragraph] of paragraphs.entries()) {
    if (performance.now() - paused > 50) {
      onProgress(index, paragraphs.length);
      await breathe(signal);
      paused = performance.now();
    }
    const right = textDirection(paragraph) === "rtl";
    const shaped = shapeText(loaded.fonts, { text: breakLongWords(loaded.fonts, paragraph, size, room), fontSize: size, align: right ? "right" : "left", color: "#121826" }, room);
    const lines = Math.round(shaped.height / lineHeight);
    for (let from = 0; from < lines;) {
      if (used >= perPage) {
        page = pdf.addPage([width, height]);
        used = 0;
      }
      const to = Math.min(lines, from + perPage - used);
      const part = takeLines(shaped, from, to, lineHeight);
      const pad = size * 0.2;
      if (part.glyphs.length) {
        writer.draw(page, part, size, "#121826", {
          x: right ? width - MARGIN - part.width + pad : MARGIN - pad,
          y: height - MARGIN - used * lineHeight - part.height, width: part.width, height: part.height,
        }, 0);
      }
      used += to - from;
      from = to;
    }
  }
  writer.finish();
  return { blob: await pdfBlob(pdf), pages: pdf.getPageCount() };
}
