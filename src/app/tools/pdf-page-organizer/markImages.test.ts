import { describe, expect, it } from "vitest";
import { textDirection } from "@/features/pdf/textLayout";
import { inkBounds, wrapLines } from "./markImages";

describe("mark images", () => {
  it("takes each line's direction from its first letter", () => {
    expect(textDirection("123 - مدفوع Paid")).toBe("rtl");
    expect(textDirection("Paid مدفوع")).toBe("ltr");
  });

  it("wraps at spaces and keeps typed line breaks", () => {
    expect(wrapLines("one two three\nfour", 7, (line) => line.length)).toEqual(["one two", "three", "four"]);
  });

  it("finds the drawn area and ignores clear pixels", () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    data[(1 * 4 + 2) * 4 + 3] = 255;
    data[(2 * 4 + 1) * 4 + 3] = 255;
    data[3] = 2;
    expect(inkBounds(data, 4, 4)).toEqual({ left: 1, top: 1, width: 2, height: 2 });
    expect(inkBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
  });
});
