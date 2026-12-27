import { describe, expect, it, vi } from "vitest";
import { checkPdfFile, isAbort, PDF_MAX_BYTES, PdfError, pdfErrorMessage, untilAborted } from "./pdfFile";
import { imageSize } from "./renderPage";

const problem = (file: File) => checkPdfFile(file).then(() => "none", (error: PdfError) => error.code);

describe("checkPdfFile", () => {
  it("accepts a PDF, whatever its name", async () => {
    expect(await problem(new File(["%PDF-1.7\n"], "دليل"))).toBe("none");
    expect(await problem(new File(["\n\n%PDF-1.4"], "late-header.pdf"))).toBe("none");
  });
  it("rejects empty files and other files named .pdf", async () => {
    expect(await problem(new File([], "a.pdf"))).toBe("empty");
    expect(await problem(new File(["\u0089PNG\r\n"], "photo.pdf", { type: "application/pdf" }))).toBe("not-pdf");
  });
  it("rejects a large file without reading it", async () => {
    const slice = vi.fn();
    expect(await problem({ size: PDF_MAX_BYTES + 1, slice } as unknown as File)).toBe("too-large");
    expect(slice).not.toHaveBeenCalled();
  });
});

it("never shows a library's own error text", () => {
  expect(pdfErrorMessage(new Error("secret.pdf at 0x1f"))).not.toContain("secret");
  expect(pdfErrorMessage(new PdfError("too-large"))).toContain("50 MB");
});

describe("untilAborted", () => {
  it("stops waiting for work that never ends", async () => {
    const controller = new AbortController();
    const waiting = untilAborted(new Promise(() => {}), controller.signal);
    controller.abort();
    expect(isAbort(await waiting.catch((error) => error))).toBe(true);
  });
  it("passes results and errors through", async () => {
    const { signal } = new AbortController();
    expect(await untilAborted(Promise.resolve(3), signal)).toBe(3);
    await expect(untilAborted(Promise.reject(new Error("x")), signal)).rejects.toThrow("x");
  });
});

describe("imageSize", () => {
  it("matches the resolution", () => {
    expect(imageSize(612, 792, 72)).toMatchObject({ width: 612, height: 792, reduced: false });
    expect(imageSize(612, 792, 300)).toMatchObject({ width: 2550, height: 3300, dpi: 300, reduced: false });
  });
  it("reduces pages older browsers could not hold", () => {
    const poster = imageSize(2384, 3370, 300);
    expect(poster.reduced).toBe(true);
    expect(poster.dpi).toBeLessThan(300);
    expect(poster.width * poster.height).toBeLessThanOrEqual(4096 * 4096);
    expect(poster.width / poster.height).toBeCloseTo(2384 / 3370, 3);
  });
  it("never makes an image without a size", () => expect(imageSize(0.1, 700, 96).width).toBe(1));
});
