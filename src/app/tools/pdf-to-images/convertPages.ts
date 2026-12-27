import type { PDFDocumentProxy } from "pdfjs-dist";
import { baseName, padded } from "@/features/pdf/output";
import { PdfError, untilAborted } from "@/features/pdf/pdfFile";
import { canvasToBlob, releaseCanvas, renderPdfPage } from "@/features/pdf/renderPage";

export type ImageFormat = "jpg" | "png" | "webp";
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
export type ImageOptions = { format: ImageFormat; dpi: number; quality: number };
export type PageImage = {
  page: number;
  name: string;
  blob: Blob;
  /** A small copy for the results list, so full images are not decoded. */
  thumbnail: Blob;
  width: number;
  height: number;
  /** Set when the page was too large for the chosen resolution. */
  reducedDpi?: number;
};

/** The images and their ZIP are all held in memory. Lower it if real phones cannot cope. */
const MAX_OUTPUT_BYTES = 250 * 1024 * 1024;
const THUMBNAIL = 200;

/** Numbers have equal length, so files stay in page order when sorted by name. */
export function imageName(base: string, page: number, pageCount: number, format: ImageFormat) {
  return `${base}-page-${padded(page, pageCount)}.${format}`;
}

async function makeThumbnail(source: HTMLCanvasElement) {
  const scale = Math.min(1, THUMBNAIL / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new PdfError("out-of-memory");
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  try {
    return await canvasToBlob(canvas, "image/jpeg", 0.8);
  } finally {
    releaseCanvas(canvas);
  }
}

export async function convertPdfToImages(
  pdf: PDFDocumentProxy,
  pages: number[],
  fileName: string,
  { format, dpi, quality }: ImageOptions,
  signal: AbortSignal,
  onProgress: (done: number) => void,
) {
  const base = baseName(fileName);
  const images: PageImage[] = [];
  let bytes = 0;
  for (const page of pages) {
    signal.throwIfAborted();
    const { canvas, width, height, dpi: actualDpi, reduced } = await renderPdfPage(pdf, page, dpi, signal);
    try {
      const blob = await untilAborted(canvasToBlob(canvas, TYPES[format], quality), signal);
      const thumbnail = await untilAborted(makeThumbnail(canvas), signal);
      bytes += blob.size;
      if (bytes > MAX_OUTPUT_BYTES) throw new PdfError("output-too-large");
      images.push({ page, name: imageName(base, page, pdf.numPages, format), blob, thumbnail, width, height, ...(reduced ? { reducedDpi: actualDpi } : {}) });
    } finally {
      releaseCanvas(canvas);
    }
    onProgress(images.length);
  }
  return images;
}
