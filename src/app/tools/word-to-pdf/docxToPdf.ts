import { breathe, pdfBlob } from "@/features/pdf/editPdf";
import { createFlow, type FlowPage } from "@/features/pdf/flowPdf";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";
import { unsupportedCharacters } from "@/features/pdf/textLayout";
import { cleanText } from "../text-to-pdf/engine";
import type { WordBlock } from "./readDocx";

const HEADINGS = { 0: 1, 1: 1.7, 2: 1.4, 3: 1.2 } as const;

export async function docxToPdf(blocks: WordBlock[], page: FlowPage & { size: number }, signal: AbortSignal, onProgress: (done: number, total: number) => void, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  const [{ PDFDocument }, loaded] = await Promise.all([import("pdf-lib"), loadFonts()]);
  const pdf = await PDFDocument.create();
  const flow = await createFlow(pdf, loaded, page);
  const unknown = new Set<string>();
  const usable = (text: string) => {
    const clean = cleanText(text);
    unsupportedCharacters(loaded.fonts, clean).forEach((char) => unknown.add(char));
    return clean;
  };
  let skipped = 0;
  for (const [index, block] of blocks.entries()) {
    if (index % 10 === 0) { await breathe(signal); onProgress(index, blocks.length); }
    if (block.kind === "break") flow.newPage();
    else if (block.kind === "text") {
      if (block.heading) flow.gap(page.size * 0.6);
      flow.text(usable(block.text), page.size * HEADINGS[block.heading], block.indent);
      flow.gap(page.size * 0.45);
    } else if (block.kind === "image") {
      try {
        flow.image(block.type === "png" ? await pdf.embedPng(block.bytes) : await pdf.embedJpg(block.bytes), block);
      } catch { skipped += 1; }
      flow.gap(page.size * 0.6);
    } else {
      await flow.table(block.rows.map((row) => row.map(usable)), { size: page.size * 0.9, headings: 0, rightToLeft: block.rightToLeft }, signal);
      flow.gap(page.size * 0.8);
    }
  }
  flow.finish();
  return { blob: await pdfBlob(pdf), pages: pdf.getPageCount(), unknown: [...unknown], skipped };
}
