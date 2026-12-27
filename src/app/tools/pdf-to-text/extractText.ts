import type { PDFDocumentProxy } from "pdfjs-dist";
import { PdfError, untilAborted } from "@/features/pdf/pdfFile";

export async function extractText(document: PDFDocumentProxy, pages: number[], markPages: boolean, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const parts: string[] = [];
  const empty: number[] = [];
  for (const [index, number] of pages.entries()) {
    const page = await untilAborted(document.getPage(number), signal);
    const { items } = await untilAborted(page.getTextContent(), signal);
    const text = items.map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "").join("").replace(/[ \t]+\n/g, "\n").trim();
    page.cleanup();
    if (!text) empty.push(number);
    parts.push(markPages ? `--- Page ${number} ---\n${text}` : text);
    onProgress(index + 1, pages.length);
  }
  if (empty.length === pages.length) throw new PdfError("no-text");
  return { text: `${parts.filter(Boolean).join("\n\n")}\n`, empty };
}
