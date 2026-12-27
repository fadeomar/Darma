import type { PDFDict, PDFRawStream, PDFRef } from "pdf-lib";
import { breathe, loadEditablePdf } from "@/features/pdf/editPdf";
import { openPdfInWorker } from "@/features/pdf/openPdf";
import { padded } from "@/features/pdf/output";
import { PdfError, untilAborted } from "@/features/pdf/pdfFile";
import { canvasToBlob, releaseCanvas } from "@/features/pdf/renderPage";

export type FoundImage = {
  id: string;
  name: string;
  pages: number[];
  width: number;
  height: number;
  blob: Blob;
  /** "original" is the picture's own file. "redrawn" was decoded and saved again as PNG. */
  how: "original" | "redrawn";
};
export type StoredImage = { ref: PDFRef; stream: PDFRawStream; pages: number[]; width: number; height: number; jpeg: boolean };

const MAX_PIXELS = 16_777_216;
export const MAX_IMAGES = 500;

/** Pictures used on each page, including those inside stamps and other parts. Each is listed once. */
export async function listImages(bytes: ArrayBuffer | Uint8Array, signal: AbortSignal) {
  const [lib, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const { PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef } = lib;
  const found = new Map<PDFRef, StoredImage>();
  const name = PDFName.of;
  const isMask = (dict: PDFDict) => dict.lookup(name("ImageMask"))?.toString() === "true";
  for (const [index, page] of pdf.getPages().entries()) {
    if (index % 20 === 0) await breathe(signal);
    const seen = new Set<PDFDict>();
    const visit = (resources: PDFDict | undefined) => {
      if (!resources || seen.has(resources)) return;
      seen.add(resources);
      for (const kind of ["XObject", "Pattern"]) {
        const items = resources.lookup(name(kind));
        if (!(items instanceof PDFDict)) continue;
        for (const [, ref] of items.entries()) {
          const stream = pdf.context.lookup(ref);
          if (!(ref instanceof PDFRef) || !(stream instanceof PDFRawStream)) continue;
          if (stream.dict.lookup(name("Subtype")) !== name("Image")) {
            const inner = stream.dict.lookup(name("Resources"));
            if (inner instanceof PDFDict) visit(inner);
            continue;
          }
          // Shapes used to cut out other pictures have no colours of their own.
          if (isMask(stream.dict)) continue;
          const known = found.get(ref);
          if (known) { if (known.pages.at(-1) !== index + 1) known.pages.push(index + 1); continue; }
          const size = (key: string) => { const value = stream.dict.lookup(name(key)); return value instanceof PDFNumber ? value.asNumber() : 0; };
          const filter = stream.dict.lookup(name("Filter"));
          const only = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
          const space = stream.dict.lookup(name("ColorSpace"));
          // A JPG with see-through parts, or with colours changed by the PDF, is not complete by itself.
          const plain = ["SMask", "Mask", "Decode"].every((key) => !stream.dict.has(name(key))) && (space === name("DeviceRGB") || space === name("DeviceGray") || (space instanceof PDFArray && space.lookup(0) === name("ICCBased") && !/N 4\b/.test(pdf.context.lookup(space.get(1))?.toString() ?? "")));
          found.set(ref, { ref, stream, pages: [index + 1], width: size("Width"), height: size("Height"), jpeg: only === name("DCTDecode") && plain });
        }
      }
    };
    visit(page.node.Resources());
  }
  return { pdf, images: [...found.values()].filter((image) => image.width > 0 && image.height > 0) };
}

/** A page that shows only this picture, one point for each pixel, so the PDF engine decodes it. */
async function redraw(source: Awaited<ReturnType<typeof listImages>>["pdf"], image: StoredImage, signal: AbortSignal) {
  const { PDFDocument, PDFName, PDFObjectCopier } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const ref = pdf.context.register(PDFObjectCopier.for(source.context, pdf.context).copy(image.stream));
  const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (image.width * image.height)));
  const [width, height] = [Math.max(1, Math.floor(image.width * scale)), Math.max(1, Math.floor(image.height * scale))];
  const page = pdf.addPage([width, height]);
  page.node.set(PDFName.of("Resources"), pdf.context.obj({ XObject: { Picture: ref } }));
  page.node.set(PDFName.of("Contents"), pdf.context.register(pdf.context.stream(`q ${width} 0 0 ${height} 0 0 cm /Picture Do Q`)));
  const { task, close } = await openPdfInWorker(await pdf.save());
  try {
    const opened = await untilAborted(task.promise, signal);
    const shown = await untilAborted(opened.getPage(1), signal);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    // Taken first, or pdf.js makes a canvas that cannot be see-through.
    canvas.getContext("2d");
    await untilAborted(shown.render({ canvas, viewport: shown.getViewport({ scale: 1 }), background: "rgba(0,0,0,0)" }).promise, signal);
    const blob = await canvasToBlob(canvas, "image/png");
    releaseCanvas(canvas);
    return { blob, width, height };
  } finally { close(); }
}

export async function extractImages(bytes: ArrayBuffer | Uint8Array, smallest: number, base: string, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const { pdf, images } = await listImages(bytes, signal);
  const wanted = images.filter((image) => Math.max(image.width, image.height) >= smallest);
  if (wanted.length > MAX_IMAGES) throw new PdfError("output-too-large");
  const files: FoundImage[] = [];
  let failed = 0;
  for (const [index, image] of wanted.entries()) {
    await breathe(signal);
    const label = `${base}-image-${padded(index + 1, wanted.length)}`;
    const common = { id: image.ref.toString(), pages: image.pages };
    if (image.jpeg) files.push({ ...common, name: `${label}.jpg`, how: "original", width: image.width, height: image.height, blob: new Blob([image.stream.getContents() as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }) });
    else {
      try {
        files.push({ ...common, name: `${label}.png`, how: "redrawn", ...await redraw(pdf, image, signal) });
      } catch (error) {
        signal.throwIfAborted();
        if (error instanceof PdfError && error.code === "out-of-memory") throw error;
        failed += 1;
      }
    }
    onProgress(index + 1, wanted.length);
  }
  return { files, failed, small: images.length - wanted.length };
}
