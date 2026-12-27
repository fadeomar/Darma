import type { PDFDocument, PDFPage } from "pdf-lib";
import { PdfError } from "./pdfFile";

export const PDF_TYPE = "application/pdf";

export async function loadEditablePdf(bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  const { PDFDocument } = await import("pdf-lib");
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    // pdf-lib's own error class fails `instanceof` in its published build.
    throw new PdfError(/is encrypted/i.test((error as Error)?.message) ? "restricted" : "broken");
  }
}

export async function pdfBlob(pdf: PDFDocument) {
  // Form answers are drawn by the code that changes them. pdf-lib would redraw them without Arabic.
  return new Blob([await pdf.save({ updateFieldAppearances: false }) as Uint8Array<ArrayBuffer>], { type: PDF_TYPE });
}

/** Lets the page respond, and stops if the person has cancelled. */
export async function breathe(signal: AbortSignal) {
  await new Promise((resolve) => setTimeout(resolve));
  signal.throwIfAborted();
}

/** The page as people see it: its visible area, turned by its rotation. */
export function pageFrame(page: PDFPage) {
  const { x, y, width, height } = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = angle % 180 !== 0;
  return {
    angle,
    width: sideways ? height : width,
    height: sideways ? width : height,
    /** Turns a point measured from the visible bottom left into the PDF's own coordinates. */
    toPdf(left: number, up: number) {
      if (angle === 90) return { x: x + width - up, y: y + left };
      if (angle === 180) return { x: x + width - left, y: y + height - up };
      if (angle === 270) return { x: x + up, y: y + height - left };
      return { x: x + left, y: y + up };
    },
  };
}

/** A rectangle in the PDF, as fractions of the page people see. */
export function shownRect(page: PDFPage, rect: { x: number; y: number; width: number; height: number }) {
  const box = page.getCropBox();
  const { angle } = pageFrame(page);
  const at = (x: number, y: number) => {
    const [a, b] = [(x - box.x) / box.width, 1 - (y - box.y) / box.height];
    return angle === 90 ? [1 - b, a] : angle === 180 ? [1 - a, 1 - b] : angle === 270 ? [b, 1 - a] : [a, b];
  };
  const [[ax, ay], [bx, by]] = [at(rect.x, rect.y), at(rect.x + rect.width, rect.y + rect.height)];
  return { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(ax - bx), height: Math.abs(ay - by) };
}
