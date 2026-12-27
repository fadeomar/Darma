import type { PDFDocument } from "pdf-lib";
import { loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";

export const FIELDS = [["title", "Title"], ["author", "Author"], ["subject", "Subject"], ["keywords", "Keywords"]] as const;
export type Details = Record<(typeof FIELDS)[number][0], string>;

/**
 * Takes out the document details, XMP and private data that programs leave,
 * wherever they are. Objects are deleted, not only unlinked, or they would
 * still be in the file.
 */
async function clearDetails(pdf: PDFDocument) {
  const { PDFDict, PDFName, PDFRef, PDFStream } = await import("pdf-lib");
  const { context } = pdf;
  if (context.trailerInfo.Info instanceof PDFRef) context.delete(context.trailerInfo.Info);
  context.trailerInfo.Info = undefined;
  const unwanted = ["Metadata", "PieceInfo", "LastModified"].map((name) => PDFName.of(name));
  for (const [, object] of context.enumerateIndirectObjects()) {
    const dict = object instanceof PDFStream ? object.dict : object instanceof PDFDict ? object : null;
    if (!dict) continue;
    for (const key of unwanted) {
      const value = dict.get(key);
      if (value instanceof PDFRef) context.delete(value);
      if (value) dict.delete(key);
    }
  }
  // XMP that nothing points to any more.
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (object instanceof PDFStream && object.dict.get(PDFName.of("Type")) === PDFName.of("Metadata")) context.delete(ref);
  }
}

/** Saves the PDF with only these details. Empty ones are left out. */
export async function saveDetails(bytes: ArrayBuffer | Uint8Array, details: Partial<Details>) {
  const pdf = await loadEditablePdf(bytes);
  await clearDetails(pdf);
  const { title, author, subject, keywords } = Object.fromEntries(Object.entries(details).map(([key, value]) => [key, value.trim()])) as Partial<Details>;
  if (title) pdf.setTitle(title);
  if (author) pdf.setAuthor(author);
  if (subject) pdf.setSubject(subject);
  if (keywords) pdf.setKeywords([keywords]);
  return pdfBlob(pdf);
}
