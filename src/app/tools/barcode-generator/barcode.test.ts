import { expect, it } from "vitest";
import { checkColors, normalizeBarcode, parseBarcodeLines } from "./barcode";
import { renderBarcode } from "./renderBarcode";

it("computes and verifies retail check digits while preserving leading zeros", () => {
  expect(normalizeBarcode("590123412345", "ean13")).toBe("5901234123457");
  expect(normalizeBarcode("03600029145", "upca")).toBe("036000291452");
  expect(normalizeBarcode("036000291452", "upca")).toBe("036000291452");
  expect(() => normalizeBarcode("5901234123458", "ean13")).toThrow("should be 7");
  expect(() => normalizeBarcode("0360002914X", "upca")).toThrow("11 digits");
});

it("keeps printable Code 128 data as entered and rejects unsupported Code 39 text", () => {
  expect(normalizeBarcode(" INV-20 <> ", "code128")).toBe(" INV-20 <> ");
  expect(() => normalizeBarcode("سلام", "code128")).toThrow(/ASCII/);
  expect(() => normalizeBarcode("a*bc", "code39")).toThrow(/uppercase/);
  expect(normalizeBarcode("A-9/$%", "code39")).toBe("A-9/$%");
});

it("reports original line numbers and bounds batch size", () => {
  expect(() => parseBarcodeLines("AB\n\ninvalid", "code39", true)).toThrow(/^Line 3:/);
  expect(parseBarcodeLines("AA\r\n\r\nBB", "code39", true)).toEqual(["AA", "BB"]);
  expect(() => parseBarcodeLines(Array(26).fill("AA").join("\n"), "code39", true)).toThrow(/25/);
});

it("rejects low contrast and emits a self-contained SVG at the natural export size", () => {
  expect(() => checkColors("#aaaaaa", "#ffffff")).toThrow(/contrast/);
  expect(() => checkColors("#111111", "#eeeeee")).not.toThrow();
  const symbol = renderBarcode('A<>&"B', { format: "code128", scale: 3, height: 16, showText: true, bar: "#000000", background: "#ffffff" });
  expect(symbol.svg).toMatch(new RegExp(`^<svg width="${symbol.width}" height="${symbol.height}"`));
  expect(symbol.svg).not.toMatch(/<script|<foreignObject|<text|onload=/);
});
