import {
  concatTransformationMatrix, degrees, lineTo, LineCapStyle, LineJoinStyle, moveTo, PDFArray, PDFDocument, PDFName, popGraphicsState, pushGraphicsState, rgb,
  setGraphicsState, setLineCap, setLineJoin, setLineWidth, setStrokingRgbColor, stroke, type PDFImage, type PDFPage,
} from "pdf-lib";
import { pdfMarkPlacement, type MarkOf, type PageMark } from "@/features/pdf/page/pageMarks";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";
import { createTextWriter } from "@/features/pdf/textPdf";

export type OrganizedPage = {
  id: string;
  sourceId: string;
  index: number;
  rotation: number;
  marks?: PageMark[];
};

const channels = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255);

/** Pen lines and shapes, as real lines that stay sharp at any size. */
function drawInk(page: PDFPage, mark: MarkOf<"ink">) {
  const { x, y, width, height } = pdfMarkPlacement(mark);
  const radians = mark.angle * Math.PI / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const [red, green, blue] = channels(mark.color);
  const { context } = page.doc;
  const state = page.node.newExtGState("DarmaInk", context.register(context.obj({ Type: "ExtGState", CA: mark.opacity })));
  page.pushOperators(
    pushGraphicsState(), setGraphicsState(state), concatTransformationMatrix(cos, sin, -sin, cos, x, y),
    setStrokingRgbColor(red, green, blue), setLineWidth(mark.width), setLineCap(LineCapStyle.Round), setLineJoin(LineJoinStyle.Round),
    ...mark.strokes.flatMap((points) => points.map((point, at) => (at ? lineTo : moveTo)(point.x * width, (1 - point.y) * height))),
    stroke(), popGraphicsState(),
  );
}

export async function createOrganizedPdf(
  pages: OrganizedPage[],
  sources: ReadonlyMap<string, PDFDocument>,
  loadFonts: () => Promise<LoadedFonts> = loadTextFonts,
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
    group.forEach((page, index) => {
      const { node } = copies[index];
      // Copies of one page share this array, so a mark on one would show on all.
      const contents = node.Contents();
      if (contents instanceof PDFArray) node.set(PDFName.of("Contents"), contents.clone());
      copiedPages.set(page.id, copies[index]);
    });
  }

  const images = new Map<string, PDFImage>();
  const needsFonts = pages.some((page) => page.marks?.some((mark) => mark.kind === "text" && mark.shaped));
  let writer: ReturnType<typeof createTextWriter> | undefined;
  if (needsFonts) {
    // Only loaded when there is text to write.
    writer = createTextWriter(output, await loadFonts());
  }
  for (const page of pages) {
    const copy = copiedPages.get(page.id)!;
    copy.setRotation(degrees((copy.getRotation().angle + page.rotation + 360) % 360));
    for (const mark of page.marks ?? []) {
      const placement = { ...pdfMarkPlacement(mark), rotate: degrees(mark.angle) };
      if (mark.kind === "highlight") {
        const [red, green, blue] = channels(mark.color);
        copy.drawRectangle({ ...placement, color: rgb(red, green, blue), opacity: mark.opacity });
      } else if (mark.kind === "ink") {
        drawInk(copy, mark);
      } else if (mark.kind === "text" && mark.shaped) {
        writer!.draw(copy, mark.shaped, mark.fontSize, mark.color, placement, mark.angle);
      } else {
        // Pictures, signatures, and text the bundled fonts cannot draw.
        const source = mark.kind === "image" ? mark.src : mark.png;
        if (!source) throw new Error("A mark is not ready yet. Edit it and try again.");
        let image = images.get(source);
        if (!image) {
          image = source.startsWith("data:image/jpeg") ? await output.embedJpg(source) : await output.embedPng(source);
          images.set(source, image);
        }
        copy.drawImage(image, { ...placement, ...(mark.kind === "image" && mark.opacity < 1 ? { opacity: mark.opacity } : {}) });
      }
    }
    output.addPage(copy);
  }
  writer?.finish();
  return output.save();
}
