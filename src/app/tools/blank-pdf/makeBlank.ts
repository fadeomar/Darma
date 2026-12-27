import { breathe, pdfBlob } from "@/features/pdf/editPdf";
import { MM } from "@/features/pdf/paper";

export type BlankOptions = { width: number; height: number; pages: number; color: string; pattern: "blank" | "lined" | "grid" | "dots"; spacing: number };

export async function makeBlank({ width, height, pages, color, pattern, spacing }: BlankOptions, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const { closePath, fill, lineTo, moveTo, PDFDocument, rgb, setFillingRgbColor, setLineWidth, setStrokingRgbColor, stroke } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255);
  const step = spacing * MM;
  const edge = Math.min(15 * MM, Math.min(width, height) * 0.08);
  for (let index = 0; index < pages; index += 1) {
    if (index % 20 === 0) await breathe(signal);
    const page = pdf.addPage([width, height]);
    if (color.toLowerCase() !== "#ffffff") page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(red, green, blue) });
    if (pattern !== "blank") {
      const lines = [setLineWidth(0.5), setStrokingRgbColor(0.62, 0.68, 0.76), setFillingRgbColor(0.5, 0.56, 0.65)];
      const ys: number[] = [];
      const xs: number[] = [];
      for (let y = height - edge; y >= edge - 0.01; y -= step) ys.push(y);
      for (let x = edge; x <= width - edge + 0.01; x += step) xs.push(x);
      const right = pattern === "lined" ? width - edge : xs.at(-1)!;
      if (pattern === "dots") for (const y of ys) for (const x of xs) lines.push(moveTo(x - 0.6, y - 0.6), lineTo(x + 0.6, y - 0.6), lineTo(x + 0.6, y + 0.6), lineTo(x - 0.6, y + 0.6), closePath(), fill());
      else {
        for (const y of ys) lines.push(moveTo(edge, y), lineTo(right, y), stroke());
        if (pattern === "grid") for (const x of xs) lines.push(moveTo(x, height - edge), lineTo(x, ys.at(-1)!), stroke());
      }
      page.pushOperators(...lines);
    }
    onProgress(index + 1, pages);
  }
  return pdfBlob(pdf);
}
