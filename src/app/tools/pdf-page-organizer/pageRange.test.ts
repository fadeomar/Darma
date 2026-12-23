import { describe, expect, it } from "vitest";
import { parsePageRange } from "./pageRange";

describe("PDF output page range", () => {
  it("selects unique positions in output order", () => {
    expect(parsePageRange("5, 3–4, 1-3", 6)).toEqual([0, 1, 2, 3, 4]);
  });

  it("rejects out-of-range and incomplete selections", () => {
    for (const range of ["", "0", "1-9", "3-1", "2,", "1, all", "1.5"]) {
      expect(parsePageRange(range, 5)).toBeNull();
    }
  });
});
