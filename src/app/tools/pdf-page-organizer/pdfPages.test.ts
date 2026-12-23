import { degrees, PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { createOrganizedPdf, type OrganizedPage } from "./pdfPages";

describe("PDF Page Organizer export", () => {
  it("preserves interleaved source order, page sizes and original rotations", async () => {
    const invoice = await PDFDocument.create();
    invoice.addPage([300, 400]);
    invoice.addPage([310, 410]).setRotation(degrees(270));
    const receipts = await PDFDocument.create();
    receipts.addPage([450, 600]);

    const pages: OrganizedPage[] = [
      { id: "b1", sourceId: "b", index: 0, rotation: 90 },
      { id: "a2", sourceId: "a", index: 1, rotation: 90 },
      { id: "a1", sourceId: "a", index: 0, rotation: 0 },
    ];
    const sources = new Map([["a", invoice], ["b", receipts]]);
    const result = await PDFDocument.load(await createOrganizedPdf(pages, sources));

    expect(result.getPages().map((page) => [page.getWidth(), page.getHeight(), page.getRotation().angle]))
      .toEqual([[450, 600, 90], [310, 410, 0], [300, 400, 0]]);
    expect(invoice.getPage(1).getRotation().angle).toBe(270);

    const selection = await PDFDocument.load(await createOrganizedPdf([pages[1]], sources));
    expect(selection.getPageCount()).toBe(1);
    expect(selection.getPage(0).getWidth()).toBe(310);
  });

  it("keeps duplicate pages independent when their rotations change", async () => {
    const source = await PDFDocument.create();
    source.addPage([300, 400]);
    const original = { id: "a1", sourceId: "a", index: 0, rotation: 0 };
    const duplicate = { ...original, id: "a2", rotation: 270 };
    const result = await PDFDocument.load(await createOrganizedPdf([original, duplicate], new Map([["a", source]])));
    expect(result.getPages().map((page) => page.getRotation().angle)).toEqual([0, 270]);
  });

  it("rejects empty output or pages without source documents", async () => {
    await expect(createOrganizedPdf([], new Map())).rejects.toThrow("Choose at least one page");
    await expect(createOrganizedPdf([
      { id: "a1", sourceId: "a", index: 0, rotation: 0 },
    ], new Map())).rejects.toThrow("A source PDF is missing");
  });
});
