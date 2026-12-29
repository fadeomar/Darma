import { expect, it } from "vitest";
import { changedRows, diffLines, diffPatch, diffStats, isCoarse, pieces, rowSpans } from "./diff";

it("finds changed lines and the exact words that changed", () => {
  const diff = diffLines("Tea\r\nCoffee with milk\r\nWater", "Tea\nCoffee with oat milk\nWater\nمرحبا");
  expect(diffPatch(diff)).toBe("  Tea\n- Coffee with milk\n+ Coffee with oat milk\n  Water\n+ مرحبا");
  expect(diffStats(diff)).toEqual({ added: 2, removed: 1 });
  const added = pieces(diff[2].text, rowSpans(diff)[2]);
  expect(added.map((piece) => piece.text).join("")).toBe("Coffee with oat milk");
  expect(added.filter((piece) => piece.on).map((piece) => piece.text.trim())).toEqual(["oat"]);
});

it("treats equal texts as the same and shows only the lines near a change", () => {
  expect(diffStats(diffLines("a\nb", "a\r\nb"))).toEqual({ added: 0, removed: 0 });
  const lines = Array.from({ length: 50 }, (_, i) => `line ${i}`);
  const diff = diffLines(lines.join("\n"), lines.map((line, i) => i === 25 ? "new" : line).join("\n"));
  expect(changedRows(diff)).toEqual([22, 23, 24, 25, 26, 27, 28, 29]);
});

it("falls back to a whole block when the change is too large, without losing lines", () => {
  const make = (name: string) => Array.from({ length: 2500 }, (_, i) => `${name}${i}`).join("\n");
  const diff = diffLines(make("a"), make("b"));
  expect(isCoarse(diff)).toBe(true);
  expect(diff).toHaveLength(5000);
  expect(isCoarse(diffLines("a", "b"))).toBe(false);
});
