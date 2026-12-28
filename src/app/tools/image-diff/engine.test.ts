import { expect, it } from "vitest";
import { diffPixels, frameFor } from "./engine";

it("centers differently sized images in transparent space and scales to the first when requested", () => {
  const a = { width: 4, height: 7 };
  const b = { width: 8, height: 3 };
  expect(frameFor(a, b, "centre")).toEqual({ width: 8, height: 7, a: { ...a, x: 2, y: 0 }, b: { ...b, x: 0, y: 2 } });
  expect(frameFor(a, b, "scale").b).toEqual({ ...a, x: 0, y: 0 });
});

it("uses a strict RGBA threshold and ignores hidden RGB in fully transparent pixels", () => {
  const a = new Uint8ClampedArray([255, 0, 0, 0, 10, 8, 7, 255, 0, 0, 0, 120]);
  const b = new Uint8ClampedArray([0, 255, 0, 0, 16, 8, 7, 255, 0, 0, 0, 0]);
  const out = new Uint8ClampedArray(a.length);
  expect(diffPixels(a, b, 3, 6, out)).toMatchObject({ total: 3, changed: 1, box: { x: 2, y: 0, width: 1, height: 1 } });
  expect(out[3]).toBe(0);
  expect(Array.from(out.slice(8))).toEqual([255, 116, 0, 255]);
  expect(diffPixels(a, b, 3, 255).changed).toBe(0);
});
