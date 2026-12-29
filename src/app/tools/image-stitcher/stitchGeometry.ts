import type { Rect, Size } from "../_shared/raster-tools/geometry";

export type Direction = "horizontal" | "vertical";
export type Alignment = "start" | "center" | "end";

export function stitchLayout(images: Size[], direction: Direction, gap: number, alignment: Alignment) {
  const horizontal = direction === "horizontal";
  const cross = Math.max(...images.map((size) => horizontal ? size.height : size.width));
  let offset = 0;
  const placements = images.map(({ width, height }): Rect => {
    const free = cross - (horizontal ? height : width);
    const position = alignment === "center" ? Math.floor(free / 2) : alignment === "end" ? free : 0;
    const rect = { x: horizontal ? offset : position, y: horizontal ? position : offset, width, height };
    offset += (horizontal ? width : height) + gap;
    return rect;
  });
  const length = offset - gap;
  return { width: horizontal ? length : cross, height: horizontal ? cross : length, placements };
}

// Scale-to-fit dimensions adapted from Delphi Tools (0BSD).
export function fitRaster({ width, height }: Size, maxSide = 4096, maxPixels = 12_000_000) {
  const factor = Math.min(1, maxSide / Math.max(width, height), Math.sqrt(maxPixels / (width * height)));
  return { width: Math.max(1, Math.floor(width * factor)), height: Math.max(1, Math.floor(height * factor)) };
}
