import { breathe, pdfBlob } from "@/features/pdf/editPdf";
import { PdfError } from "@/features/pdf/pdfFile";
import { canvasToBlob, releaseCanvas } from "@/features/pdf/renderPage";

export type ImagePageOptions = { page: "a4" | "letter" | "fit"; margin: number };
const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const MAX_PIXELS = 16_777_216;
/** Points for one pixel when the page takes the size of the image (150 dpi). */
const FIT = 72 / 150;

/** Page size, turned to suit the image, and where the image goes on it. */
export function placeImage(width: number, height: number, { page, margin }: ImagePageOptions) {
  if (page === "fit") {
    // PDF readers do not have to support pages longer than 14,400 points.
    const scale = Math.min(FIT, (14_400 - margin * 2) / Math.max(width, height));
    const [w, h] = [width * scale, height * scale];
    return { size: [w + margin * 2, h + margin * 2] as [number, number], x: margin, y: margin, width: w, height: h };
  }
  const [short, long] = PAPER[page];
  const size: [number, number] = width > height ? [long, short] : [short, long];
  const scale = Math.min((size[0] - margin * 2) / width, (size[1] - margin * 2) / height);
  const [w, h] = [width * scale, height * scale];
  return { size, x: (size[0] - w) / 2, y: (size[1] - h) / 2, width: w, height: h };
}

export class ImageError extends Error {
  constructor(readonly file: File) { super("This image could not be opened."); }
}

/**
 * Draws the image again. This turns photos the right way up and leaves out the
 * hidden details in the file, such as where a photo was taken.
 */
async function redraw(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new ImageError(file); });
    // Drawings such as SVG may have no size of their own.
    if (!image.naturalWidth || !image.naturalHeight) throw new ImageError(file);
    const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (image.naturalWidth * image.naturalHeight)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.floor(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new PdfError("out-of-memory");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = file.type === "image/png";
    const blob = await canvasToBlob(canvas, png ? "image/png" : "image/jpeg", 0.92);
    const size = { width: canvas.width, height: canvas.height };
    releaseCanvas(canvas);
    return { ...size, png, bytes: await blob.arrayBuffer() };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function imagesToPdf(files: File[], options: ImagePageOptions, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  for (const [index, file] of files.entries()) {
    await breathe(signal);
    const { png, bytes, width, height } = await redraw(file);
    const image = png ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    const { size, ...place } = placeImage(width, height, options);
    pdf.addPage(size).drawImage(image, place);
    onProgress(index + 1, files.length);
  }
  return pdfBlob(pdf);
}
