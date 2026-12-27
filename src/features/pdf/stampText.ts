import type { PDFDocument, PDFPage } from "pdf-lib";
import { pageFrame } from "./editPdf";
import type { LoadedFonts } from "./textFonts";
import { shapeText } from "./textLayout";
import { createTextWriter } from "./textPdf";

export type Stamp = {
  text: string;
  size: number;
  color: string;
  opacity: number;
  /** Turn on the page as people see it, in degrees anticlockwise. */
  turn: number;
  /** Centre of the text, measured from the visible bottom left. */
  centre: (page: { width: number; height: number }, text: { width: number; height: number }) => { x: number; y: number };
};

/** Writes text on pages so it is upright however the page is turned. Call `finish` once. */
export async function createStamper(pdf: PDFDocument, fonts: LoadedFonts) {
  const { popGraphicsState, pushGraphicsState, setGraphicsState } = await import("pdf-lib");
  const writer = createTextWriter(pdf, fonts);
  return {
    stamp(page: PDFPage, { text, size, color, opacity, turn, centre }: Stamp) {
      const shaped = shapeText(fonts.fonts, { text, fontSize: size, align: "center", color }, Infinity);
      const frame = pageFrame(page);
      const { x, y } = centre(frame, shaped);
      const radians = turn * Math.PI / 180;
      const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
      // From the centre of the text to its bottom left corner.
      const corner = frame.toPdf(x - (shaped.width * cos - shaped.height * sin) / 2, y - (shaped.width * sin + shaped.height * cos) / 2);
      const state = page.node.newExtGState("DarmaStamp", pdf.context.register(pdf.context.obj({ Type: "ExtGState", ca: opacity })));
      page.pushOperators(pushGraphicsState(), setGraphicsState(state));
      writer.draw(page, shaped, size, color, { ...corner, width: shaped.width, height: shaped.height }, frame.angle + turn);
      page.pushOperators(popGraphicsState());
    },
    finish: writer.finish,
  };
}
