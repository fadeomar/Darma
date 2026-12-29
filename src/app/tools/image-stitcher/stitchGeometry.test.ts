import { expect, it } from "vitest";
import { fitRaster, stitchLayout } from "./stitchGeometry";

it("preserves source dimensions and applies direction, cross-axis alignment and spacing", () => {
  const sizes = [{ width: 5, height: 2 }, { width: 3, height: 7 }];
  expect(stitchLayout(sizes, "horizontal", 3, "center")).toEqual({
    width: 11, height: 7, placements: [{ x: 0, y: 2, ...sizes[0] }, { x: 8, y: 0, ...sizes[1] }],
  });
  expect(stitchLayout(sizes, "vertical", 3, "end")).toEqual({
    width: 5, height: 12, placements: [{ x: 0, y: 0, ...sizes[0] }, { x: 2, y: 5, ...sizes[1] }],
  });
});

it("scales large results to both budgets, with a minimum of one pixel per side", () => {
  expect(fitRaster({ width: 8000, height: 1 })).toEqual({ width: 4096, height: 1 });
  const output = fitRaster({ width: 4096, height: 4096 });
  expect(output.width * output.height).toBeLessThanOrEqual(12_000_000);
  expect(output.width).toBe(output.height);
});
