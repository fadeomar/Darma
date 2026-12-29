export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

// Row-major ordering and row-column labels adapted from Delphi Tools (0BSD).
export function splitTiles(size: Size, rows: number, columns: number) {
  if (!Number.isInteger(rows) || !Number.isInteger(columns)
    || rows < 1 || columns < 1
    || rows > Math.min(10, size.height) || columns > Math.min(10, size.width)) {
    throw new RangeError("The grid must fit the image and have at most 10 rows and columns.");
  }

  return Array.from({ length: rows * columns }, (_, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const x = Math.floor(column * size.width / columns);
    const y = Math.floor(row * size.height / rows);
    return {
      label: `${row + 1}-${column + 1}`,
      x,
      y,
      width: Math.floor((column + 1) * size.width / columns) - x,
      height: Math.floor((row + 1) * size.height / rows) - y,
    };
  });
}

// Alpha bounding box adapted from Delphi Tools (0BSD).
export function keptRect(data: Uint8ClampedArray, width: number, height: number): Rect | null {
  let top = height;
  let bottom = -1;
  let left = width;
  let right = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue;
      if (y < top) top = y;
      bottom = y;
      if (x < left) left = x;
      if (x > right) right = x;
    }
  }
  if (bottom < 0) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
