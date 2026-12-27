import { breathe, loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";
import { createStamper } from "@/features/pdf/stampText";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";
import { shapeText, unsupportedCharacters } from "@/features/pdf/textLayout";

export type WatermarkOptions = { text: string; angle: "diagonal" | "straight"; color: string; opacity: number };

/** Characters our fonts cannot write, so people can change them first. */
export async function watermarkProblems(text: string, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  return unsupportedCharacters((await loadFonts()).fonts, text);
}

export async function addWatermark(
  bytes: ArrayBuffer | Uint8Array, pages: number[], { text, angle, color, opacity }: WatermarkOptions, signal: AbortSignal,
  onProgress: (done: number, total: number) => void, loadFonts: () => Promise<LoadedFonts> = loadTextFonts,
) {
  const [pdf, fonts] = await Promise.all([loadEditablePdf(bytes), loadFonts()]);
  const stamper = await createStamper(pdf, fonts);
  const natural = shapeText(fonts.fonts, { text, fontSize: 100, align: "center", color }, Infinity);
  for (const [index, number] of pages.entries()) {
    if (index % 20 === 0) await breathe(signal);
    const page = pdf.getPage(number - 1);
    const box = page.getCropBox();
    const sideways = page.getRotation().angle % 180 !== 0;
    const [width, height] = sideways ? [box.height, box.width] : [box.width, box.height];
    const turn = angle === "straight" ? 0 : Math.atan2(height, width) * 180 / Math.PI;
    // Fits the page, and short words do not fill it.
    const length = angle === "straight" ? width * 0.8 : Math.hypot(width, height) * 0.62;
    const size = Math.min(100 * length / natural.width, Math.min(width, height) * 0.2);
    stamper.stamp(page, { text, size, color, opacity, turn, centre: (frame) => ({ x: frame.width / 2, y: frame.height / 2 }) });
    onProgress(index + 1, pages.length);
  }
  stamper.finish();
  return pdfBlob(pdf);
}
