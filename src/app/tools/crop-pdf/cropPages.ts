import { breathe, loadEditablePdf, pageFrame, pdfBlob } from "@/features/pdf/editPdf";

/** Distance to cut from each side of the page as people see it, in points. */
export type Margins = { top: number; right: number; bottom: number; left: number };
/** A page is never cut to less than this (about 1 cm). */
export const SMALLEST = 28;

/** `margins` can depend on the page, because sizes differ within one file. */
export async function cropPages(
  bytes: ArrayBuffer | Uint8Array, pages: number[], margins: (page: { width: number; height: number }) => Margins,
  signal: AbortSignal, onProgress: (done: number, total: number) => void,
) {
  const [{ PDFName }, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const tooSmall: number[] = [];
  for (const [index, number] of pages.entries()) {
    if (index % 25 === 0) await breathe(signal);
    const page = pdf.getPage(number - 1);
    const frame = pageFrame(page);
    const cut = margins(frame);
    if (frame.width - cut.left - cut.right < SMALLEST || frame.height - cut.top - cut.bottom < SMALLEST) {
      tooSmall.push(number);
      continue;
    }
    const a = frame.toPdf(cut.left, cut.bottom);
    const b = frame.toPdf(frame.width - cut.right, frame.height - cut.top);
    page.setCropBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    // Print boxes larger than the new page would contradict it.
    for (const box of ["BleedBox", "TrimBox", "ArtBox"]) page.node.delete(PDFName.of(box));
    onProgress(index + 1, pages.length);
  }
  return { blob: await pdfBlob(pdf), tooSmall };
}
