import { degrees, PDFDocument } from "pdf-lib";

export type OrganizedPage = {
  id: string;
  sourceId: string;
  index: number;
  rotation: number;
};

export async function createOrganizedPdf(
  pages: OrganizedPage[],
  sources: ReadonlyMap<string, PDFDocument>,
) {
  if (!pages.length) throw new Error("Choose at least one page.");

  const pagesBySource = new Map<string, OrganizedPage[]>();
  for (const page of pages) {
    const group = pagesBySource.get(page.sourceId) ?? [];
    group.push(page);
    pagesBySource.set(page.sourceId, group);
  }

  const output = await PDFDocument.create();
  const copiedPages = new Map<string, ReturnType<PDFDocument["getPage"]>>();
  for (const [sourceId, group] of pagesBySource) {
    const source = sources.get(sourceId);
    if (!source) throw new Error("A source PDF is missing.");

    const copies = await output.copyPages(source, group.map((page) => page.index));
    group.forEach((page, index) => copiedPages.set(page.id, copies[index]));
  }

  for (const page of pages) {
    const copy = copiedPages.get(page.id)!;
    copy.setRotation(degrees((copy.getRotation().angle + page.rotation + 360) % 360));
    output.addPage(copy);
  }
  return output.save();
}
