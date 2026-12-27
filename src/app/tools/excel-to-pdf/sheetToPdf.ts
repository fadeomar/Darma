import { pdfBlob } from "@/features/pdf/editPdf";
import { createFlow, type FlowPage } from "@/features/pdf/flowPdf";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";
import { unsupportedCharacters } from "@/features/pdf/textLayout";
import { cleanText } from "../text-to-pdf/engine";
import type { WorkSheet } from "./readXlsx";

export async function sheetToPdf(sheet: WorkSheet, page: FlowPage & { size: number; headings: number; title: boolean }, signal: AbortSignal, onProgress: (done: number, total: number) => void, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  const [{ PDFDocument }, loaded] = await Promise.all([import("pdf-lib"), loadFonts()]);
  const pdf = await PDFDocument.create();
  const flow = await createFlow(pdf, loaded, page);
  const rows = sheet.rows.map((row) => row.map(cleanText));
  const unknown = unsupportedCharacters(loaded.fonts, [...new Set(rows.flat().join(""))].join(""));
  if (page.title) { flow.text(sheet.name, page.size * 1.5); flow.gap(page.size * 0.6); }
  const result = await flow.table(rows, { size: page.size, headings: page.headings, rightToLeft: sheet.rightToLeft, breaks: new Set(sheet.breaks) }, signal, onProgress);
  flow.finish();
  return { blob: await pdfBlob(pdf), pages: pdf.getPageCount(), unknown, size: result?.size ?? page.size };
}
