import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";
import { createRecogniser, createTextLayer, OCR_DPI, type OcrLanguage, type OcrPage } from "@/features/pdf/ocr";
import { PdfError, untilAborted } from "@/features/pdf/pdfFile";
import { releaseCanvas, renderPdfPage } from "@/features/pdf/renderPage";
import { loadTextFonts } from "@/features/pdf/textFonts";

/** Tested on a desktop computer. Each page can take several seconds. */
export const MAX_OCR_PAGES = 50;
export type ReadPage = {
  page: number;
  text: string;
  /** "had-text": the page already had text, so it was not read again. */
  state: "read" | "had-text" | "empty" | "failed";
  confidence?: number;
};

/** A few characters can be a stamp or a page number on a scan. */
const ENOUGH = 25;

async function existingText(document: PDFDocumentProxy, number: number, signal: AbortSignal) {
  const page = await untilAborted(document.getPage(number), signal);
  const { items } = await untilAborted(page.getTextContent(), signal);
  return items.map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "").join("").trim();
}

export async function recognisePdf(document: PDFDocumentProxy, bytes: ArrayBuffer | null, pages: number[], language: OcrLanguage, again: boolean, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const results: ReadPage[] = [];
  const found = new Map<number, { page: OcrPage; width: number; height: number }>();
  let recogniser: Awaited<ReturnType<typeof createRecogniser>> | undefined;
  try {
    for (const [index, number] of pages.entries()) {
      signal.throwIfAborted();
      const text = await existingText(document, number, signal);
      if (!again && text.replace(/\s/g, "").length >= ENOUGH) results.push({ page: number, text, state: "had-text" });
      else {
        recogniser ??= await createRecogniser(language, signal);
        try {
          // One page picture at a time, so long files do not fill the memory.
          const { canvas, width, height } = await renderPdfPage(document, number, OCR_DPI, signal);
          try {
            const page = await recogniser.read(canvas);
            if (page.lines.length) found.set(number, { page, width, height });
            results.push({ page: number, text: page.text, state: page.text ? "read" : "empty", confidence: page.confidence });
          } finally { releaseCanvas(canvas); }
        } catch (error) {
          signal.throwIfAborted();
          if (error instanceof PdfError && error.code === "engine-failed") throw error;
          results.push({ page: number, text: "", state: "failed" });
        }
      }
      onProgress(index + 1, pages.length);
    }
  } finally { recogniser?.close(); }

  if (!bytes || !found.size) return { results, blob: null };
  const [pdf, fonts] = await Promise.all([loadEditablePdf(bytes), loadTextFonts()]);
  const layer = await createTextLayer(pdf, fonts);
  for (const [number, { page, width, height }] of found) layer.add(pdf.getPage(number - 1), page.lines, { width, height });
  layer.finish();
  return { results, blob: await pdfBlob(pdf) };
}
