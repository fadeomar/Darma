import { describe, expect, it } from "vitest";
import { safeFileName, withExtension } from "./fileNames";

describe("safeFileName", () => {
  it.each([
    ["My Report 2.pdf", "my-report-2.pdf"],
    ["دليل الحديقة.pdf", "دليل-الحديقة.pdf"],
    ["مُحَمَّد.pdf", "مُحَمَّد.pdf"],
    ["Résumé.pdf", "résumé.pdf"],
    ["Re\u0301sume\u0301.pdf", "résumé.pdf"],
    ["日本語 ファイル.png", "日本語-ファイル.png"],
  ])("keeps the letters in %s", (input, output) => expect(safeFileName(input)).toBe(output));

  it("removes characters that are unsafe in a file name", () => {
    expect(safeFileName("../a\\b:c*?\"<>|\u0000.pdf")).toBe("..abc.pdf");
    // Direction marks could make an ending look like another one.
    expect(safeFileName("invoice\u202Efdp.exe")).toBe("invoicefdp.exe");
  });

  it("falls back when nothing is left", () => expect(safeFileName("???")).toBe("download"));
  it("adds an ending to an Arabic name", () => expect(withExtension("دليل", "zip")).toBe("دليل.zip"));
});
