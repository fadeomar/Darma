import { breathe, loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";
import { createStamper } from "@/features/pdf/stampText";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";

export type NumberOptions = {
  place: `${"top" | "bottom"}-${"left" | "center" | "right"}`;
  style: "number" | "of-total";
  digits: "western" | "arabic";
  start: number;
  skipFirst: boolean;
  size: number;
};

const MARGIN = 28;

export function pageLabel(value: number, last: number, { style, digits }: Pick<NumberOptions, "style" | "digits">) {
  const label = style === "number" ? String(value) : `${value} / ${last}`;
  return digits === "western" ? label : label.replace(/\d/g, (digit) => String.fromCharCode(0x0660 + Number(digit)));
}

export async function addPageNumbers(
  bytes: ArrayBuffer | Uint8Array, options: NumberOptions, signal: AbortSignal,
  onProgress: (done: number, total: number) => void, loadFonts: () => Promise<LoadedFonts> = loadTextFonts,
) {
  const [pdf, fonts] = await Promise.all([loadEditablePdf(bytes), loadFonts()]);
  const stamper = await createStamper(pdf, fonts);
  const pages = pdf.getPages().slice(options.skipFirst ? 1 : 0);
  const [edge, side] = options.place.split("-");
  for (const [index, page] of pages.entries()) {
    if (index % 20 === 0) await breathe(signal);
    stamper.stamp(page, {
      text: pageLabel(options.start + index, options.start + pages.length - 1, options),
      size: options.size, color: "#121826", opacity: 1, turn: 0,
      centre: (frame, text) => ({
        x: side === "left" ? MARGIN + text.width / 2 : side === "right" ? frame.width - MARGIN - text.width / 2 : frame.width / 2,
        y: edge === "top" ? frame.height - MARGIN : MARGIN,
      }),
    });
    onProgress(index + 1, pages.length);
  }
  stamper.finish();
  return pdfBlob(pdf);
}
