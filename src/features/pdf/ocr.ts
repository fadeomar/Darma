import type { PDFDocument, PDFPage } from "pdf-lib";
import { pageFrame } from "./editPdf";
import { ENGINE_FOLDER } from "./engineFiles";
import { PdfError, untilAborted } from "./pdfFile";
import type { LoadedFonts } from "./textFonts";
import { shapeText } from "./textLayout";
import { createTextWriter } from "./textPdf";

export type OcrLanguage = "eng" | "ara" | "eng+ara";
/** What someone downloads the first time, compressed. */
export const OCR_DOWNLOAD: Record<OcrLanguage, string> = { eng: "about 5 MB", ara: "about 4 MB", "eng+ara": "about 7 MB" };
/** Enough for small print, and small enough for a phone. */
export const OCR_DPI = 200;

export type OcrLine = { text: string; x0: number; y0: number; x1: number; y1: number };
export type OcrPage = { text: string; lines: OcrLine[]; confidence: number };
export type Recogniser = { read: (image: HTMLCanvasElement) => Promise<OcrPage>; close: () => void };

/** Invisible direction marks that Tesseract adds. They would break searching. */
const clean = (text: string) => text.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");

/** Everything comes from this site. The defaults would use an outside address. */
export async function createRecogniser(language: OcrLanguage, signal: AbortSignal, onLoading?: (fraction: number) => void): Promise<Recogniser> {
  const { createWorker } = await import("tesseract.js").catch(() => { throw new PdfError("engine-failed"); });
  const address = (path: string) => new URL(`${ENGINE_FOLDER}/tesseract/${path}`, window.location.origin).toString();
  let failed: (error: unknown) => void = () => {};
  const failure = new Promise<never>((_, reject) => { failed = reject; });
  failure.catch(() => {});
  const starting = createWorker(language.split("+"), 1, {
    workerPath: address("worker.min.js"), corePath: address("core"), langPath: address("lang"),
    workerBlobURL: false, gzip: true,
    logger: ({ status, progress }) => { if (/loading|initializ/.test(status)) onLoading?.(progress); },
    errorHandler: failed,
  });
  const end = () => { void starting.then((worker) => worker.terminate()).catch(() => {}); };
  try {
    const worker = await untilAborted(Promise.race([starting, failure]), signal);
    return {
      async read(image) {
        const { data } = await untilAborted(worker.recognize(image, {}, { text: true, blocks: true }), signal);
        return {
          text: clean(data.text).trim(),
          confidence: data.confidence,
          lines: (data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines)).flatMap(({ text, bbox }) => {
            const words = clean(text).trim();
            return words && bbox.x1 > bbox.x0 && bbox.y1 > bbox.y0 ? [{ text: words, ...bbox }] : [];
          }),
        };
      },
      close: end,
    };
  } catch (error) {
    end();
    if (signal.aborted || error instanceof PdfError) throw error;
    throw new PdfError("engine-failed");
  }
}

/**
 * Adds invisible text over a scan so it can be searched and copied. Tesseract's
 * own PDF stores Arabic backwards, so Darma's text writer is used instead.
 */
export async function createTextLayer(pdf: PDFDocument, loaded: LoadedFonts) {
  const { popGraphicsState, pushGraphicsState, setTextRenderingMode, TextRenderingMode } = await import("pdf-lib");
  const writer = createTextWriter(pdf, loaded);
  return {
    /** `image` is the size of the picture that was read, in pixels, the right way up. */
    add(page: PDFPage, lines: OcrLine[], image: { width: number; height: number }) {
      const frame = pageFrame(page);
      const [sx, sy] = [frame.width / image.width, frame.height / image.height];
      page.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Invisible));
      for (const line of lines) {
        const shaped = shapeText(loaded.fonts, { text: line.text, fontSize: 12, align: "left", color: "#000000" }, Infinity);
        // Dots and marks without text of their own would be drawn as visible shapes.
        const glyphs = shaped.glyphs.filter((glyph) => glyph.unicode.length);
        if (!glyphs.length) continue;
        const corner = frame.toPdf(line.x0 * sx, frame.height - line.y1 * sy);
        writer.draw(page, { ...shaped, glyphs }, 12, "#000000", { ...corner, width: (line.x1 - line.x0) * sx, height: (line.y1 - line.y0) * sy }, frame.angle);
      }
      page.pushOperators(popGraphicsState());
    },
    finish: writer.finish,
  };
}
