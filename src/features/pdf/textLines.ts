import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { untilAborted } from "./pdfFile";
import { textDirection } from "./textLayout";

/** A piece of text on the page people see: left edge, baseline from the top, size, in points. */
export type TextPiece = { text: string; x: number; right: number; y: number; size: number };
export type TextLine = { pieces: TextPiece[]; y: number; size: number };
export type PageText = { width: number; height: number; pieces: TextPiece[] };

export async function readPieces(document: PDFDocumentProxy, number: number, signal: AbortSignal): Promise<PageText> {
  const page: PDFPageProxy = await untilAborted(document.getPage(number), signal);
  const { items } = await untilAborted(page.getTextContent(), signal);
  const view = page.getViewport({ scale: 1 });
  const [a, b, c, d, e, f] = view.transform as number[];
  const pieces = items.flatMap((item) => {
    if (!("str" in item) || !item.str.trim()) return [];
    const [ta, tb, , , tx, ty] = item.transform as number[];
    // Text turned on its side is not part of the lines people read.
    const [dx, dy] = [a * ta + c * tb, b * ta + d * tb];
    if (Math.abs(dy) > Math.abs(dx) * 0.2 || dx <= 0) return [];
    const x = a * tx + c * ty + e;
    return [{ text: item.str, x, right: x + item.width, y: b * tx + d * ty + f, size: item.height || Math.hypot(ta, tb) }];
  });
  page.cleanup();
  return { width: view.width, height: view.height, pieces };
}

/** Pieces that sit on the same line, from the top of the page. */
export function groupLines(pieces: TextPiece[]): TextLine[] {
  const lines: TextLine[] = [];
  for (const piece of [...pieces].sort((one, two) => one.y - two.y || one.x - two.x)) {
    const line = lines.at(-1);
    if (line && Math.abs(line.y - piece.y) <= Math.max(2, Math.min(line.size, piece.size) * 0.35)) {
      line.pieces.push(piece);
      line.size = Math.max(line.size, piece.size);
    } else lines.push({ pieces: [piece], y: piece.y, size: piece.size });
  }
  for (const line of lines) line.pieces.sort((one, two) => one.x - two.x);
  return lines;
}

/** Joins neighbours. A clear gap is a space; a wide one starts a new part. */
export function splitLine(line: TextLine, wide = 1.2): TextPiece[] {
  const parts: TextPiece[] = [];
  const members: TextPiece[][] = [];
  for (const piece of line.pieces) {
    const last = parts.at(-1);
    if (last && piece.x - last.right < line.size * wide) {
      members.at(-1)!.push(piece);
      last.right = Math.max(last.right, piece.right);
    } else {
      parts.push({ ...piece });
      members.push([piece]);
    }
  }
  return parts.map((part, at) => ({ ...part, text: joinPieces(members[at], line.size) }));
}

function joinPieces(pieces: TextPiece[], size: number) {
  const right = textDirection(pieces.map(({ text }) => text).join(" ")) === "rtl";
  // Arabic lines are read from the right.
  const ordered = right ? [...pieces].reverse() : pieces;
  return ordered.reduce((text, piece, at) => {
    if (!at) return piece.text;
    const before = ordered[at - 1];
    const gap = right ? before.x - piece.right : piece.x - before.right;
    const spaced = /\s$/.test(text) || /^\s/.test(piece.text) || gap < size * 0.12;
    return `${text}${spaced ? "" : " "}${piece.text}`;
  }, "").replace(/\s+/g, " ").trim();
}

export type Paragraph = { text: string; heading: boolean };

/**
 * Paragraphs of a one-column page. `columns` is true when text sits side by side
 * on many lines, because the order may then be wrong.
 */
export function toParagraphs({ width, pieces }: PageText): { paragraphs: Paragraph[]; columns: boolean } {
  const lines = groupLines(pieces);
  if (!lines.length) return { paragraphs: [], columns: false };
  const sizes = new Map<number, number>();
  for (const line of lines) {
    const key = Math.round(line.size * 2) / 2;
    sizes.set(key, (sizes.get(key) ?? 0) + line.pieces.reduce((sum, piece) => sum + piece.text.length, 0));
  }
  const body = [...sizes].sort((a, b) => b[1] - a[1])[0][0];
  const split = lines.map((line) => splitLine(line, 2));
  const beside = split.filter((parts) => parts.length > 1 && parts.some((part) => part.x > width * 0.4) && parts.some((part) => part.right < width * 0.6));
  const gaps = lines.slice(1).map((line, at) => (line.y - lines[at].y) / Math.max(line.size, lines[at].size)).filter((gap) => gap > 0.5 && gap < 3).sort((a, b) => a - b);
  const usual = gaps[Math.floor(gaps.length / 3)] ?? 1.3;
  const paragraphs: Paragraph[] = [];
  lines.forEach((line, at) => {
    const text = splitLine(line, Infinity)[0].text;
    const previous = lines[at - 1];
    const heading = line.size > body * 1.18 && text.length < 200;
    const last = paragraphs.at(-1);
    const near = previous && (line.y - previous.y) / Math.max(line.size, previous.size) < usual * 1.35 && Math.abs(line.size - previous.size) < body * 0.12;
    // A list item starts a paragraph of its own.
    const item = /^([•▪◦‣*–-]|\(?\d{1,3}[.)])\s/.test(text);
    if (last && near && !item && last.heading === heading) last.text = /[a-z]-$/.test(last.text) && /^[a-z]/.test(text) ? last.text.slice(0, -1) + text : `${last.text} ${text}`;
    else paragraphs.push({ text, heading });
  });
  return { paragraphs, columns: beside.length >= 4 && beside.length > lines.length * 0.3 };
}
