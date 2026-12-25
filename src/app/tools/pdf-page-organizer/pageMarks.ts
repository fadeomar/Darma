export type Point = { x: number; y: number };
export type MarkRect = Point & { width: number; height: number };
export type PageBox = readonly [number, number, number, number];
import type { ShapedText } from "./textLayout";

export type MarkSurface = { angle: number; box: PageBox; aspect: number };
export type TextAlign = "left" | "center" | "right";
export type TextStyle = { text: string; fontSize: number; color: string; align: TextAlign };
type MarkPosition = { id: string; angle: number; box: PageBox; rect: MarkRect };

export type PageMark = MarkPosition & (
  | { kind: "highlight"; color: string; opacity: number }
  /**
   * `shaped` is written to the PDF as real text. `png` is used only when the
   * bundled fonts lack a character, listed in `unsupported`.
   */
  | ({ kind: "text"; png: string; label: string; shaped?: ShapedText; unsupported?: string[] } & TextStyle)
  | { kind: "signature"; png: string; label: string }
);

export type MarkOf<Kind extends PageMark["kind"]> = Extract<PageMark, { kind: Kind }>;

/** A mark being added or changed that is not written to the page yet. */
export type MarkDraft = { mark: PageMark; isNew: boolean };

export function isEmptyText(mark: PageMark) {
  return mark.kind === "text" && !mark.text.trim();
}

/** The page's marks once a draft is applied. Text left empty is not kept. */
export function applyDraft(marks: PageMark[], { mark, isNew }: MarkDraft): PageMark[] {
  if (isEmptyText(mark)) return isNew ? marks : marks.filter((entry) => entry.id !== mark.id);
  return isNew ? [...marks, mark] : marks.map((entry) => entry.id === mark.id ? mark : entry);
}

export const HIGHLIGHT_COLORS = [
  { name: "Yellow", value: "#ffd100" },
  { name: "Green", value: "#5ddb6e" },
  { name: "Blue", value: "#55b7ff" },
  { name: "Pink", value: "#ff6fb5" },
] as const;

export const TEXT_COLORS = [
  { name: "Black", value: "#121826" },
  { name: "Blue", value: "#14469c" },
  { name: "Red", value: "#b3261e" },
  { name: "Green", value: "#1e6b36" },
  { name: "White", value: "#ffffff" },
] as const;

/** Page width and height in PDF points, as seen by a mark added at `angle`. */
export function framePoints(box: PageBox, angle: number) {
  const width = box[2] - box[0];
  const height = box[3] - box[1];
  return rotationAngle(angle) % 180 === 0 ? { width, height } : { width: height, height: width };
}

/** Which edges a resize handle moves: -1 is left or top, 1 is right or bottom. */
export type Handle = { x: -1 | 0 | 1; y: -1 | 0 | 1 };

const MIN_SIZE = 0.01;

/**
 * Resizes a rectangle from one handle, keeping the opposite side fixed and the
 * result on the page. With `keepRatio`, width and height scale together.
 */
export function resizeByHandle(rect: MarkRect, handle: Handle, delta: Point, keepRatio: boolean): MarkRect {
  const limit = (value: number, max: number) => Math.max(Math.min(MIN_SIZE, max), Math.min(max, value));
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  const maxWidth = handle.x < 0 ? right : 1 - rect.x;
  const maxHeight = handle.y < 0 ? bottom : 1 - rect.y;
  let width = handle.x ? limit(rect.width + handle.x * delta.x, maxWidth) : rect.width;
  let height = handle.y ? limit(rect.height + handle.y * delta.y, maxHeight) : rect.height;
  if (keepRatio && handle.x && handle.y) {
    const wide = (rect.width + handle.x * delta.x) / rect.width;
    const tall = (rect.height + handle.y * delta.y) / rect.height;
    const wanted = Math.abs(wide - 1) > Math.abs(tall - 1) ? wide : tall;
    const min = Math.max(MIN_SIZE / rect.width, MIN_SIZE / rect.height);
    const scale = Math.min(Math.max(wanted, min), maxWidth / rect.width, maxHeight / rect.height);
    width = rect.width * scale;
    height = rect.height * scale;
  }
  return {
    x: handle.x < 0 ? right - width : rect.x,
    y: handle.y < 0 ? bottom - height : rect.y,
    width,
    height,
  };
}

/** The rectangle spanned by two points dragged out on the page. */
export function rectFromPoints(a: Point, b: Point): MarkRect {
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  const x = clamp(Math.min(a.x, b.x));
  const y = clamp(Math.min(a.y, b.y));
  return { x, y, width: clamp(Math.max(a.x, b.x)) - x, height: clamp(Math.max(a.y, b.y)) - y };
}

export function rotationAngle(angle: number) {
  return ((angle % 360) + 360) % 360;
}

export function rotatePoint(point: Point, angle: number): Point {
  switch (rotationAngle(angle)) {
    case 90: return { x: 1 - point.y, y: point.x };
    case 180: return { x: 1 - point.x, y: 1 - point.y };
    case 270: return { x: point.y, y: 1 - point.x };
    default: return point;
  }
}

export function moveMarkRect(rect: MarkRect, offset: Point): MarkRect {
  return {
    ...rect,
    x: Math.max(0, Math.min(1 - rect.width, rect.x + offset.x)),
    y: Math.max(0, Math.min(1 - rect.height, rect.y + offset.y)),
  };
}

export function resizeMarkRect(rect: MarkRect, scale: number): MarkRect {
  const size = Math.min(Math.max(scale, 0.01 / rect.width), (1 - rect.x) / rect.width, (1 - rect.y) / rect.height);
  return { ...rect, width: rect.width * size, height: rect.height * size };
}

export function pdfMarkPlacement(mark: PageMark) {
  const [left, bottom, right, top] = mark.box;
  const boxWidth = right - left;
  const boxHeight = top - bottom;
  const { x, y, width, height } = mark.rect;
  const bottomLeft = rotatePoint({ x, y: y + height }, -mark.angle);
  const sideways = rotationAngle(mark.angle) % 180 !== 0;
  return {
    x: left + bottomLeft.x * boxWidth,
    y: top - bottomLeft.y * boxHeight,
    width: width * (sideways ? boxHeight : boxWidth),
    height: height * (sideways ? boxWidth : boxHeight),
  };
}

/** A mark's rectangle as it appears on a page shown at `angle`. */
export function rectInFrame(mark: Pick<PageMark, "angle" | "rect">, angle: number): MarkRect {
  const { x, y, width, height } = mark.rect;
  const a = rotatePoint({ x, y }, angle - mark.angle);
  const b = rotatePoint({ x: x + width, y: y + height }, angle - mark.angle);
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}

/** Moves a mark by an offset measured on screen, whatever rotation it was added at. */
export function moveOnScreen(mark: Pick<PageMark, "angle" | "rect">, angle: number, offset: Point): MarkRect {
  const origin = rotatePoint({ x: 0, y: 0 }, mark.angle - angle);
  const next = rotatePoint(offset, mark.angle - angle);
  return moveMarkRect(mark.rect, { x: next.x - origin.x, y: next.y - origin.y });
}

const GAP = 0.012;

function overlaps(a: MarkRect, b: MarkRect) {
  return a.x < b.x + b.width + GAP && b.x < a.x + a.width + GAP
    && a.y < b.y + b.height + GAP && b.y < a.y + a.height + GAP;
}

/**
 * First spot for a new mark that does not cover an existing one. Looks down the
 * preferred column from `start`, then wraps to the top and tries other columns.
 * A crowded page falls back to a small cascade so marks never stack exactly.
 */
export function findFreeRect(size: { width: number; height: number }, taken: MarkRect[], start: Point): MarkRect {
  const maxX = 1 - size.width;
  const maxY = 1 - size.height;
  const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
  const startY = clamp(start.y, maxY);
  const step = size.height + GAP * 2;
  const rows: number[] = [];
  for (let y = startY; y <= maxY; y += step) rows.push(y);
  for (let y = Math.min(0.05, maxY); y < startY; y += step) rows.push(y);
  for (const column of [start.x, 0.08, 0.56, 0.32]) {
    const x = clamp(column, maxX);
    for (const y of rows) {
      const rect = { x, y, ...size };
      if (!taken.some((other) => overlaps(rect, other))) return rect;
    }
  }
  const nudge = 0.02 * ((taken.length % 8) + 1);
  return { x: clamp(start.x + nudge, maxX), y: clamp(startY + nudge, maxY), ...size };
}
