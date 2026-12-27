import type { PDFDocument, PDFImage, PDFPage } from "pdf-lib";
import { breakLongWords, takeLines } from "@/app/tools/text-to-pdf/engine";
import { breathe } from "./editPdf";
import type { LoadedFonts } from "./textFonts";
import { shapeText, textDirection, type ShapedText } from "./textLayout";
import { createTextWriter } from "./textPdf";

export type FlowPage = { width: number; height: number; margin: number };
export type TableOptions = {
  size: number;
  /** Rows repeated at the top of each page. */
  headings: number;
  rightToLeft: boolean;
  /** Rows after which a new page starts, counted from 0. */
  breaks?: Set<number>;
};
export class TableTooWide extends Error {}

const INK = "#121826";
const SMALLEST = 5;

/** Puts text, pictures and tables down the page, one after another. */
export async function createFlow(pdf: PDFDocument, loaded: LoadedFonts, { width, height, margin }: FlowPage) {
  const { rgb } = await import("pdf-lib");
  const writer = createTextWriter(pdf, loaded);
  const { fonts } = loaded;
  const room = width - margin * 2;
  let page: PDFPage | null = null;
  let top = 0;

  const newPage = () => { page = pdf.addPage([width, height]); top = height - margin; return page; };
  const left = () => page ? top - margin : 0;
  const ensure = (space: number) => { if (!page || left() < space - 0.01) newPage(); return page!; };

  function shape(text: string, size: number, space: number) {
    const align = textDirection(text) === "rtl" ? "right" as const : "left" as const;
    return shapeText(fonts, { text: text.split("\n").map((line) => breakLongWords(fonts, line, size, space)).join("\n"), fontSize: size, align, color: INK }, space);
  }
  function draw(target: PDFPage, part: ShapedText, size: number, x: number, space: number, y: number, right: boolean) {
    if (!part.glyphs.length) return;
    const pad = size * 0.2;
    writer.draw(target, part, size, INK, { x: right ? x + space - part.width + pad : x - pad, y: y - part.height, width: part.width, height: part.height }, 0);
  }

  return {
    newPage,
    gap(space: number) { if (page) top = Math.max(margin, top - space); },
    text(text: string, size: number, indent = 0) {
      const right = textDirection(text) === "rtl";
      const lineHeight = size * 1.4;
      const shaped = shape(text, size, room - indent);
      const lines = Math.round(shaped.height / lineHeight);
      for (let from = 0; from < lines;) {
        const target = ensure(lineHeight);
        const to = Math.min(lines, from + Math.max(1, Math.floor((left() + 0.01) / lineHeight)));
        draw(target, takeLines(shaped, from, to, lineHeight), size, margin + (right ? 0 : indent), room - indent, top, right);
        top -= (to - from) * lineHeight;
        from = to;
      }
    },
    image(image: PDFImage, wanted: { width: number; height: number }) {
      const scale = Math.min(1, room / wanted.width, (height - margin * 2) / wanted.height);
      const size = { width: wanted.width * scale, height: wanted.height * scale };
      const target = ensure(size.height);
      target.drawImage(image, { x: margin + (room - size.width) / 2, y: top - size.height, ...size });
      top -= size.height;
    },
    async table(rows: string[][], options: TableOptions, signal: AbortSignal, onProgress: (done: number, total: number) => void = () => {}) {
      const columns = Math.max(0, ...rows.map((row) => row.length));
      if (!columns) return;
      const measure = (text: string) => text ? shapeText(fonts, { text, fontSize: 10, align: "left", color: INK }, Infinity).width / 10 : 0;
      // For each column: the widest line, and the widest single word, for a size of 1.
      const wide = new Array<number>(columns).fill(0);
      const narrow = new Array<number>(columns).fill(0);
      for (const [index, row] of rows.entries()) {
        if (index % 100 === 0) await breathe(signal);
        row.forEach((text, at) => {
          if (!text) return;
          wide[at] = Math.max(wide[at], Math.min(38, Math.max(...text.split("\n").map(measure))));
          narrow[at] = Math.max(narrow[at], Math.min(14, Math.max(...text.split(/\s+/).map(measure))));
        });
      }
      const padding = 4;
      const need = (values: number[], size: number) => values.reduce((sum, value) => sum + Math.max(1.5, value) * size + padding * 2, 0);
      let size = options.size;
      while (size > SMALLEST && need(wide, size) > room && need(narrow, size) > room) size -= 0.5;
      if (need(narrow.map((value) => Math.min(value, 3)), size) > room) throw new TableTooWide();
      const small = narrow.map((value) => Math.max(1.5, value) * size + padding * 2);
      const large = wide.map((value, at) => Math.max(small[at], value * size + padding * 2));
      const [smallest, largest] = [small.reduce((a, b) => a + b, 0), large.reduce((a, b) => a + b, 0)];
      const share = largest <= room ? 1 : smallest >= room ? 0 : (room - smallest) / (largest - smallest);
      const shrink = smallest > room ? room / smallest : 1;
      const widths = small.map((value, at) => (value + (large[at] - value) * share) * shrink);
      const total = widths.reduce((a, b) => a + b, 0);
      const starts = widths.map((_, at) => {
        const before = widths.slice(0, at).reduce((a, b) => a + b, 0);
        return options.rightToLeft ? width - margin - before - widths[at] : margin + before;
      });
      const lineHeight = size * 1.4;
      const border = { borderWidth: 0.5, borderColor: rgb(0.6, 0.63, 0.68) };
      const prepared = (row: string[]) => {
        const cells = Array.from({ length: columns }, (_, at) => row[at] ? shape(row[at], size, Math.max(size, widths[at] - padding * 2)) : null);
        return { row, cells, lines: Math.max(1, ...cells.map((cell) => cell ? Math.round(cell.height / lineHeight) : 0)) };
      };
      type Prepared = ReturnType<typeof prepared>;
      const drawRow = ({ row, cells }: Prepared, from: number, to: number, heading: boolean) => {
        const tall = (to - from) * lineHeight + padding;
        cells.forEach((cell, at) => {
          page!.drawRectangle({ x: starts[at], y: top - tall, width: widths[at], height: tall, ...border, ...(heading ? { color: rgb(0.93, 0.94, 0.96) } : {}) });
          if (cell) draw(page!, takeLines(cell, from, to, lineHeight), size, starts[at] + padding, widths[at] - padding * 2, top - padding / 2, textDirection(row[at]) === "rtl");
        });
        top -= tall;
      };
      const headings = rows.slice(0, options.headings).map(prepared);
      const headingHeight = headings.reduce((sum, item) => sum + item.lines * lineHeight + padding, 0);
      const full = height - margin * 2;
      // Headings that fill the page would leave no room for anything else.
      const repeat = headingHeight < full * 0.4;
      const start = () => { newPage(); if (repeat) for (const item of headings) drawRow(item, 0, item.lines, true); };
      const body = repeat ? rows.slice(options.headings) : rows;
      const firstSpace = headingHeight + lineHeight + padding;
      if (!page || left() < Math.min(full, firstSpace)) start();
      else if (repeat) for (const item of headings) drawRow(item, 0, item.lines, true);
      for (const [index, row] of body.entries()) {
        if (index % 50 === 0) { await breathe(signal); onProgress(index, body.length); }
        const item = prepared(row);
        const fits = Math.floor((full - (repeat ? headingHeight : 0) - padding) / lineHeight);
        for (let from = 0; from < item.lines;) {
          const space = Math.floor((left() - padding + 0.01) / lineHeight);
          const rest = item.lines - from;
          if (space < rest && (rest <= fits || space < 1)) { start(); continue; }
          const to = from + Math.min(rest, space);
          drawRow(item, from, to, false);
          from = to;
        }
        if (options.breaks?.has(index + (repeat ? options.headings : 0)) && index < body.length - 1) start();
      }
      return { size, total };
    },
    finish() { if (!page) newPage(); writer.finish(); },
  };
}
