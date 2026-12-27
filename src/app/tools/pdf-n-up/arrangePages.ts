import { breathe, loadEditablePdf, pdfBlob, pageFrame } from "@/features/pdf/editPdf";

export type SheetLayout = "2" | "4" | "9" | "booklet" | "contact";
export type SheetOptions = {
  layout: SheetLayout; paper: "a4" | "letter"; rightToLeft: boolean; border: boolean;
  /** Only for a contact sheet. */
  contact?: { columns: number; rows: number; gap: number; labels: boolean; pages?: number[] };
};

const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const GRID = { "2": [2, 1], "4": [2, 2], "9": [3, 3], booklet: [2, 1] } as const;
/** Room under each page for its number. */
const LABEL = 14;

/** Page numbers from 1 for each side of paper, left to right and top to bottom. Null is a blank space. */
export function sheetOrder(pageCount: number, layout: SheetLayout, rightToLeft: boolean, contact?: SheetOptions["contact"]): Array<Array<number | null>> {
  const [columns, rows] = layout === "contact" ? [contact!.columns, contact!.rows] : GRID[layout];
  const perSheet = columns * rows;
  const sheets: Array<Array<number | null>> = [];
  if (layout === "booklet") {
    // Four pages on each piece of paper, so the last ones may be blank.
    const total = Math.ceil(pageCount / 4) * 4;
    const page = (value: number) => value <= pageCount ? value : null;
    for (let side = 0; side < total / 2; side += 1) {
      const [low, high] = [page(side + 1), page(total - side)];
      sheets.push(side % 2 === 0 ? [high, low] : [low, high]);
    }
  } else {
    const pages = (layout === "contact" && contact!.pages) || Array.from({ length: pageCount }, (_, index) => index + 1);
    for (let first = 0; first < pages.length; first += perSheet) {
      sheets.push(Array.from({ length: perSheet }, (_, index) => pages[first + index] ?? null));
    }
  }
  if (!rightToLeft) return sheets;
  return sheets.map((sheet) => Array.from({ length: rows }, (_, row) => sheet.slice(row * columns, (row + 1) * columns).reverse()).flat());
}

export async function arrangePages(bytes: ArrayBuffer | Uint8Array, { layout, paper, rightToLeft, border, contact }: SheetOptions, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const [{ PDFDocument, StandardFonts, degrees, rgb }, source] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const pdf = await PDFDocument.create();
  const [columns, rows] = layout === "contact" ? [contact!.columns, contact!.rows] : GRID[layout];
  const [short, long] = PAPER[paper];
  // Two pages side by side need the paper turned.
  const [width, height] = columns > rows ? [long, short] : [short, long];
  const margin = layout === "booklet" ? 18 : 24;
  const gap = layout === "booklet" ? 0 : layout === "contact" ? contact!.gap : 12;
  const labels = layout === "contact" && contact!.labels;
  const font = labels ? await pdf.embedFont(StandardFonts.Helvetica) : null;
  const cell = { width: (width - margin * 2 - gap * (columns - 1)) / columns, height: (height - margin * 2 - gap * (rows - 1)) / rows - (labels ? LABEL : 0) };
  const sheets = sheetOrder(source.getPageCount(), layout, rightToLeft, contact);
  for (const [index, sheet] of sheets.entries()) {
    if (index % 5 === 0) await breathe(signal);
    const target = pdf.addPage([width, height]);
    for (const [slot, number] of sheet.entries()) {
      if (!number) continue;
      const page = source.getPage(number - 1);
      const { x, y, width: boxWidth, height: boxHeight } = page.getCropBox();
      const frame = pageFrame(page);
      const scale = Math.min(cell.width / frame.width, cell.height / frame.height);
      const shown = { width: frame.width * scale, height: frame.height * scale };
      const left = margin + (slot % columns) * (cell.width + gap) + (cell.width - shown.width) / 2;
      const top = height - margin - Math.floor(slot / columns) * (cell.height + gap + (labels ? LABEL : 0));
      const bottom = top - cell.height + (cell.height - shown.height) / 2;
      // Pages without content cannot be embedded, and have nothing to show.
      if (page.node.Contents()) {
        const embedded = await pdf.embedPage(page, { left: x, bottom: y, right: x + boxWidth, top: y + boxHeight });
        // Embedding drops the page's own rotation, so it is applied here.
        const origin = { 0: [0, 0], 90: [0, shown.height], 180: [shown.width, shown.height], 270: [shown.width, 0] }[frame.angle]!;
        target.drawPage(embedded, { x: left + origin[0], y: bottom + origin[1], width: boxWidth * scale, height: boxHeight * scale, rotate: degrees(-frame.angle) });
      }
      if (border) target.drawRectangle({ x: left, y: bottom, ...shown, borderWidth: 0.5, borderColor: rgb(0.45, 0.45, 0.45) });
      if (font) {
        const text = String(number);
        const size = 9;
        target.drawText(text, { x: margin + (slot % columns) * (cell.width + gap) + (cell.width - font.widthOfTextAtSize(text, size)) / 2, y: top - cell.height - LABEL + 4, size, font });
      }
    }
    onProgress(index + 1, sheets.length);
  }
  return { blob: await pdfBlob(pdf), sheets: sheets.length };
}
