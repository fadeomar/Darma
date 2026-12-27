import type { PDFArray, PDFDict, PDFPage } from "pdf-lib";
import { breathe, loadEditablePdf, pageFrame, pdfBlob } from "@/features/pdf/editPdf";

export type ResizeOptions = {
  width: number;
  height: number;
  /** "match" turns the paper to suit each page. */
  orientation: "match" | "portrait" | "landscape";
  margin: number;
};

/** The new page as people will see it. */
export function targetSize(page: { width: number; height: number }, { width, height, orientation }: ResizeOptions) {
  const [short, long] = [Math.min(width, height), Math.max(width, height)];
  const wide = orientation === "landscape" || (orientation === "match" && page.width > page.height);
  return wide ? { width: long, height: short } : { width: short, height: long };
}

type Pdflib = typeof import("pdf-lib");

/** Moves links, notes and form fields with the content under them. */
function moveAnnotations(lib: Pdflib, page: PDFPage, scale: number, dx: number, dy: number, seen: Set<PDFDict>) {
  const { PDFArray, PDFDict, PDFName, PDFNumber } = lib;
  const points = (array: PDFArray) => {
    for (let at = 0; at < array.size(); at += 1) {
      const value = array.lookup(at);
      if (value instanceof PDFNumber) array.set(at, PDFNumber.of(value.asNumber() * scale + (at % 2 ? dy : dx)));
    }
  };
  const annotations = page.node.Annots();
  for (let at = 0; at < (annotations?.size() ?? 0); at += 1) {
    const annotation = annotations!.lookup(at);
    if (!(annotation instanceof PDFDict) || seen.has(annotation)) continue;
    seen.add(annotation);
    for (const key of ["Rect", "QuadPoints", "Vertices", "L", "CL"]) {
      const value = annotation.lookup(PDFName.of(key));
      if (value instanceof PDFArray) points(value);
    }
    const ink = annotation.lookup(PDFName.of("InkList"));
    if (ink instanceof PDFArray) {
      for (let line = 0; line < ink.size(); line += 1) {
        const value = ink.lookup(line);
        if (value instanceof PDFArray) points(value);
      }
    }
  }
}

export async function resizePages(bytes: ArrayBuffer | Uint8Array, pages: number[], options: ResizeOptions, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const [lib, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const { clip, concatTransformationMatrix, endPath, popGraphicsState, PDFName, pushGraphicsState, rectangle } = lib;
  const moved = new Set<PDFDict>();
  const contentsSeen = new Set<unknown>();
  for (const [index, number] of pages.entries()) {
    if (index % 25 === 0) await breathe(signal);
    const page = pdf.getPage(number - 1);
    const frame = pageFrame(page);
    const target = targetSize(frame, options);
    const scale = Math.min((target.width - options.margin * 2) / frame.width, (target.height - options.margin * 2) / frame.height);
    const box = page.getCropBox();
    // The file stores the page before it is turned.
    const [width, height] = frame.angle % 180 ? [target.height, target.width] : [target.width, target.height];
    const dx = (width - box.width * scale) / 2 - box.x * scale;
    const dy = (height - box.height * scale) / 2 - box.y * scale;
    // Repeated pages can share one list of contents.
    const contents = page.node.Contents();
    if (contents instanceof lib.PDFArray && contentsSeen.has(contents)) page.node.set(PDFName.of("Contents"), contents.clone());
    const start = pdf.context.register(pdf.context.contentStream([
      pushGraphicsState(),
      concatTransformationMatrix(scale, 0, 0, scale, dx, dy),
      // Without this, content hidden by an earlier crop would show in the new margin.
      rectangle(box.x, box.y, box.width, box.height), clip(), endPath(),
    ]));
    page.node.wrapContentStreams(start, pdf.context.register(pdf.context.contentStream([popGraphicsState()])));
    contentsSeen.add(page.node.Contents());
    moveAnnotations(lib, page, scale, dx, dy, moved);
    page.setMediaBox(0, 0, width, height);
    page.setCropBox(0, 0, width, height);
    for (const name of ["BleedBox", "TrimBox", "ArtBox"]) page.node.delete(PDFName.of(name));
    onProgress(index + 1, pages.length);
  }
  return pdfBlob(pdf);
}
