import type { PDFDict, PDFDocument, PDFPage, PDFRef } from "pdf-lib";
import { breathe, loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";
import { completeAppearances } from "@/features/pdf/formText";

export type FlattenChoice = { fields: boolean; comments: boolean };
export type FlattenResult = {
  fields: number;
  comments: number;
  /** Things that have no stored picture, so they stay as they were. */
  left: number;
  signed: boolean;
};

/** Links must keep working, and an attached file is not part of the page. */
const NEVER = new Set(["Link", "Popup", "FileAttachment", "Sound", "Movie", "Screen", "RichMedia", "3D", "Redact"]);
type Pdflib = typeof import("pdf-lib");

export function hasSignature(lib: Pdflib, pdf: PDFDocument) {
  for (const [, object] of pdf.context.enumerateIndirectObjects()) {
    if (object instanceof lib.PDFDict && object.has(lib.PDFName.of("ByteRange"))) return true;
  }
  return false;
}

/** The picture a reader shows for this annotation: a stream, or one of several states. */
function appearance(lib: Pdflib, annotation: PDFDict): { ref: PDFRef; dict: PDFDict } | null {
  const { PDFDict, PDFName, PDFRef, PDFStream } = lib;
  const states = annotation.lookup(PDFName.of("AP"));
  if (!(states instanceof PDFDict)) return null;
  let holder: PDFDict = states;
  let key = PDFName.of("N");
  const normal = states.lookup(key);
  if (normal instanceof PDFDict) {
    const state = annotation.lookup(PDFName.of("AS"));
    if (!(state instanceof PDFName)) return null;
    holder = normal;
    key = state;
  }
  const ref = holder.get(key);
  const stream = holder.lookup(key);
  return ref instanceof PDFRef && stream instanceof PDFStream ? { ref, dict: stream.dict } : null;
}

function numbers(lib: Pdflib, dict: PDFDict, name: string, fallback: number[]) {
  const value = dict.lookup(lib.PDFName.of(name));
  if (!(value instanceof lib.PDFArray)) return fallback;
  return value.asArray().map((_, at) => { const item = value.lookup(at); return item instanceof lib.PDFNumber ? item.asNumber() : 0; });
}

/** Draws the picture exactly where a reader puts it (PDF 32000-1, 12.5.5). */
function drawAppearance(lib: Pdflib, page: PDFPage, annotation: PDFDict, { ref, dict }: { ref: PDFRef; dict: PDFDict }) {
  const box = numbers(lib, dict, "BBox", [0, 0, 0, 0]);
  const [a, b, c, d, e, f] = numbers(lib, dict, "Matrix", [1, 0, 0, 1, 0, 0]);
  const rect = numbers(lib, annotation, "Rect", [0, 0, 0, 0]);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [x, y] of [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]]) {
    xs.push(a * x + c * y + e);
    ys.push(b * x + d * y + f);
  }
  const [left, bottom, right, top] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const [x, y] = [Math.min(rect[0], rect[2]), Math.min(rect[1], rect[3])];
  if (right === left || top === bottom) return;
  const sx = Math.abs(rect[2] - rect[0]) / (right - left);
  const sy = Math.abs(rect[3] - rect[1]) / (top - bottom);
  // Some programs leave this out, and it is required for drawing on a page.
  dict.set(lib.PDFName.of("Type"), lib.PDFName.of("XObject"));
  dict.set(lib.PDFName.of("Subtype"), lib.PDFName.of("Form"));
  const name = page.node.newXObject("DarmaFlat", ref);
  page.pushOperators(
    lib.pushGraphicsState(), lib.concatTransformationMatrix(sx, 0, 0, sy, x - left * sx, y - bottom * sy),
    lib.drawObject(name), lib.popGraphicsState(),
  );
}

/** Turns form fields and comments into part of the page. Changes `pdf`. */
export async function flattenInto(pdf: PDFDocument, { fields, comments }: FlattenChoice, signal: AbortSignal, onProgress: (done: number, total: number) => void): Promise<FlattenResult> {
  const lib = await import("pdf-lib");
  const { PDFDict, PDFName, PDFNumber, PDFRef } = lib;
  const result: FlattenResult = { fields: 0, comments: 0, left: 0, signed: hasSignature(lib, pdf) };
  const pages = pdf.getPages();
  let fieldsLeft = false;
  for (const [index, page] of pages.entries()) {
    if (index % 10 === 0) await breathe(signal);
    const annotations = page.node.Annots();
    const kept: Array<ReturnType<NonNullable<typeof annotations>["get"]>> = [];
    for (let at = 0; at < (annotations?.size() ?? 0); at += 1) {
      const entry = annotations!.get(at);
      const annotation = annotations!.lookup(at);
      if (!(annotation instanceof PDFDict)) continue;
      const kind = annotation.lookup(PDFName.of("Subtype"));
      const type = kind instanceof PDFName ? kind.decodeText() : "";
      const isField = type === "Widget";
      if (isField ? !fields : !comments || NEVER.has(type)) {
        // A comment's pop-up goes with the comment.
        if (!(comments && type === "Popup")) {
          kept.push(entry);
          fieldsLeft ||= isField;
        }
        continue;
      }
      const flags = annotation.lookup(PDFName.of("F"));
      const hidden = flags instanceof PDFNumber && (flags.asNumber() & (2 | 32)) !== 0;
      const picture = appearance(lib, annotation);
      const empty = isField && !picture;
      if (!hidden && picture) drawAppearance(lib, page, annotation, picture);
      if (!picture && !hidden && !empty) {
        kept.push(entry);
        result.left += 1;
        continue;
      }
      if (isField) result.fields += 1;
      else result.comments += 1;
      if (entry instanceof PDFRef) pdf.context.delete(entry);
    }
    if (annotations) {
      if (kept.length) page.node.set(PDFName.of("Annots"), pdf.context.obj(kept));
      else page.node.delete(PDFName.of("Annots"));
    }
    onProgress(index + 1, pages.length);
  }
  if (fields && !fieldsLeft) pdf.catalog.delete(PDFName.of("AcroForm"));
  return result;
}

/** What there is to flatten, for the settings. */
export async function countInteractive(bytes: ArrayBuffer | Uint8Array) {
  const [lib, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const found = { fields: 0, comments: 0, signed: hasSignature(lib, pdf) };
  for (const page of pdf.getPages()) {
    const annotations = page.node.Annots();
    for (let at = 0; at < (annotations?.size() ?? 0); at += 1) {
      const annotation = annotations!.lookup(at);
      const kind = annotation instanceof lib.PDFDict ? annotation.lookup(lib.PDFName.of("Subtype")) : undefined;
      const type = kind instanceof lib.PDFName ? kind.decodeText() : "";
      if (type === "Widget") found.fields += 1;
      else if (type && !NEVER.has(type)) found.comments += 1;
    }
  }
  return found;
}

export async function flattenPdf(bytes: ArrayBuffer | Uint8Array, choice: FlattenChoice, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const pdf = await loadEditablePdf(bytes);
  if (choice.fields) {
    // Fields filled by some programs have a value but no picture of it yet.
    await completeAppearances(pdf);
  }
  const result = await flattenInto(pdf, choice, signal, onProgress);
  return { blob: await pdfBlob(pdf), ...result };
}
