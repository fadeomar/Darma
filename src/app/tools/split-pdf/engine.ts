import { parsePageRange } from "@/features/pdf/pageRange";
import { breathe, loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";
import { padded, type NamedBlob } from "@/features/pdf/output";

export type SplitMode = "ranges" | "every" | "single";

/** Page numbers from 1, one list for each new file. Null when the text cannot be read. */
export function pageGroups(mode: SplitMode, value: string, pageCount: number): number[][] | null {
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);
  if (mode === "single") return pages.map((page) => [page]);
  if (mode === "every") {
    const size = /^\d+$/.test(value.trim()) ? Number(value) : 0;
    if (size < 1 || size >= pageCount) return null;
    return Array.from({ length: Math.ceil(pageCount / size) }, (_, index) => pages.slice(index * size, (index + 1) * size));
  }
  const groups = value.split(",").map((part) => parsePageRange(part, pageCount)?.map((index) => index + 1) ?? null);
  return groups.some((group) => !group) ? null : groups as number[][];
}

/** Pages that would not be in any new file. */
export function missingPages(groups: number[][], pageCount: number) {
  const used = new Set(groups.flat());
  return Array.from({ length: pageCount }, (_, index) => index + 1).filter((page) => !used.has(page));
}

export async function splitPdf(bytes: ArrayBuffer | Uint8Array, groups: number[][], base: string, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const [{ PDFDocument }, source] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const total = source.getPageCount();
  const files: NamedBlob[] = [];
  for (const [index, group] of groups.entries()) {
    await breathe(signal);
    const pdf = await PDFDocument.create();
    for (const page of await pdf.copyPages(source, group.map((number) => number - 1))) pdf.addPage(page);
    const first = padded(group[0], total);
    const pages = group.length === 1 ? `page-${first}` : `pages-${first}-${padded(group.at(-1)!, total)}`;
    // The same range can be asked for twice.
    const repeat = files.some((file) => file.name === `${base}-${pages}.pdf`) ? `-${index + 1}` : "";
    files.push({ name: `${base}-${pages}${repeat}.pdf`, blob: await pdfBlob(pdf) });
    onProgress(index + 1, groups.length);
  }
  return files;
}
