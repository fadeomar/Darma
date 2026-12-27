import type { PDFDocumentProxy } from "pdfjs-dist";
import { PdfError, untilAborted } from "./pdfFile";

/** The canvas area older versions of Safari allow (4096 x 4096). */
const MAX_PIXELS = 16_777_216;

/** Size in pixels for a page measured in points, reduced if a browser could not hold it. */
export function imageSize(widthPoints: number, heightPoints: number, dpi: number) {
  const wanted = dpi / 72;
  const scale = Math.min(wanted, Math.sqrt(MAX_PIXELS / (widthPoints * heightPoints)));
  return {
    scale,
    width: Math.max(1, Math.floor(widthPoints * scale + 0.001)),
    height: Math.max(1, Math.floor(heightPoints * scale + 0.001)),
    dpi: Math.floor(scale * 72 + 0.001),
    reduced: scale < wanted,
  };
}

/** Draws one page. Call `releaseCanvas` once it has been used. */
export async function renderPdfPage(document: PDFDocumentProxy, pageNumber: number, dpi: number, signal: AbortSignal) {
  const page = await untilAborted(document.getPage(pageNumber), signal);
  const points = page.getViewport({ scale: 1 });
  const size = imageSize(points.width, points.height, dpi);
  const canvas = window.document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const task = page.render({ canvas, viewport: page.getViewport({ scale: size.scale }) });
  try {
    await untilAborted(task.promise, signal);
  } catch (error) {
    task.cancel();
    // Handled here, because a cancelled render also rejects its own promise.
    task.promise.catch(() => {});
    releaseCanvas(canvas);
    throw error;
  }
  page.cleanup();
  return { canvas, ...size };
}

/** Safari keeps the memory of a canvas until it has no size. */
export function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: "image/jpeg" | "image/png", quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    // Browsers return nothing when they run out of memory.
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new PdfError("out-of-memory")), type, quality);
  });
}
