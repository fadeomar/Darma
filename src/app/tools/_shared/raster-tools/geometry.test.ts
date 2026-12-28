import { describe, expect, it } from "vitest";
import { keptRect, splitTiles } from "./geometry";

describe("splitTiles", () => {
  it("uses every pixel in an odd-sized image in row-column order", () => {
    expect(splitTiles({ width: 5, height: 3 }, 2, 2)).toEqual([
      { label: "1-1", x: 0, y: 0, width: 2, height: 1 },
      { label: "1-2", x: 2, y: 0, width: 3, height: 1 },
      { label: "2-1", x: 0, y: 1, width: 2, height: 2 },
      { label: "2-2", x: 2, y: 1, width: 3, height: 2 },
    ]);
  });

  it("allows a one-pixel source and rejects grids with empty tiles", () => {
    expect(splitTiles({ width: 1, height: 1 }, 1, 1)[0]).toMatchObject({ width: 1, height: 1 });
    expect(() => splitTiles({ width: 1, height: 1 }, 1, 2)).toThrow(RangeError);
    expect(() => splitTiles({ width: 10, height: 10 }, 2.5, 3)).toThrow(RangeError);
  });
});

describe("keptRect", () => {
  it("keeps even the faintest nonzero alpha and handles single-pixel content", () => {
    const data = new Uint8ClampedArray(5 * 4 * 4);
    data[(2 * 5 + 3) * 4 + 3] = 1;
    expect(keptRect(data, 5, 4)).toEqual({ x: 3, y: 2, width: 1, height: 1 });
  });

  it("handles fully transparent and opaque images", () => {
    const pixels = new Uint8ClampedArray(8);
    expect(keptRect(pixels, 2, 1)).toBeNull();
    expect(keptRect(pixels.fill(255), 2, 1)).toEqual({ x: 0, y: 0, width: 2, height: 1 });
  });
});
