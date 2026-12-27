import type { PDFDocument } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { rewriteOperations } from "@/features/pdf/contentStream";
import { breathe, loadEditablePdf, pageFrame } from "@/features/pdf/editPdf";
import { completeAppearances } from "@/features/pdf/formText";
import { flattenInto } from "../flatten-pdf/engine";

/** Fractions of the page people see. */
export type Area = { page: number; rect: { x: number; y: number; width: number; height: number } };
export type PageArea = { page: number; left: number; top: number; right: number; bottom: number };
export type RedactMethod = "text" | "picture";
/** The parts that need a browser, so tests can use their own. */
export type RedactEngines = {
  removeContent: (input: Uint8Array, areas: PageArea[], signal: AbortSignal) => Promise<Uint8Array>;
  open: (bytes: Uint8Array, signal: AbortSignal) => Promise<{ document: PDFDocumentProxy; close: () => void }>;
  /** A JPG of the page with these areas painted black. */
  picture: (document: PDFDocumentProxy, page: number, areas: Area[], signal: AbortSignal) => Promise<Uint8Array>;
};
export type RedactResult = {
  blob: Blob;
  /** Pages that became pictures, by choice or because their text could not be checked. */
  pictures: number[];
  /** Pages where the same words appear outside the marked areas. */
  elsewhere: number[];
  layers: boolean;
};
export class RedactFailed extends Error {}

type Pdflib = typeof import("pdf-lib");
const squash = (text: string) => text.normalize("NFKC").replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, "").toLowerCase();

type Letter = { text: string; x: number; y: number };
/** Every piece of text with the middle of each character, as fractions of the page. */
async function lettersOn(document: PDFDocumentProxy, number: number) {
  const page = await document.getPage(number);
  const view = page.getViewport({ scale: 1 });
  const [a, b, c, d, e, f] = view.transform as number[];
  const { items } = await page.getTextContent();
  return items.flatMap((item) => {
    if (!("str" in item) || !item.str.trim()) return [];
    const [ta, tb, tc, td, tx, ty] = item.transform as number[];
    const length = Math.hypot(ta, tb) || 1;
    const rise = Math.hypot(tc, td) || 1;
    const characters = Array.from(item.str);
    const right = item.dir === "rtl";
    const letters: Letter[] = characters.map((text, at) => {
      const along = ((right ? characters.length - at : at) + (right ? -0.5 : 0.5)) / characters.length * item.width;
      const [x, y] = [tx + ta / length * along + tc / rise * item.height * 0.3, ty + tb / length * along + td / rise * item.height * 0.3];
      return { text, x: (a * x + c * y + e) / view.width, y: (b * x + d * y + f) / view.height };
    });
    return [{ text: item.str, letters }];
  });
}
const inside = ({ x, y }: Letter, { rect }: Area, slack = 0) => x > rect.x + slack && x < rect.x + rect.width - slack && y > rect.y + slack && y < rect.y + rect.height - slack;

/** Everything stored in the file, unpacked, for a last search. */
export function everythingIn(lib: Pdflib, pdf: PDFDocument) {
  const parts: string[] = [];
  const latin = new TextDecoder("latin1");
  const wide = new TextDecoder("utf-16be");
  for (const [, object] of pdf.context.enumerateIndirectObjects()) {
    const walk = (value: unknown, depth = 0) => {
      if (depth > 12) return;
      if (value instanceof lib.PDFString || value instanceof lib.PDFHexString) parts.push(value.decodeText());
      else if (value instanceof lib.PDFName) parts.push(value.decodeText());
      else if (value instanceof lib.PDFArray) value.asArray().forEach((item) => walk(item, depth + 1));
      else if (value instanceof lib.PDFDict) value.entries().forEach(([, item]) => walk(item, depth + 1));
      else if (value instanceof lib.PDFStream) walk(value.dict, depth + 1);
    };
    walk(object);
    if (object instanceof lib.PDFRawStream && object.dict.lookup(lib.PDFName.of("Subtype")) !== lib.PDFName.of("Image")) {
      try {
        const data = lib.decodePDFRawStream(object).decode();
        const text = latin.decode(data);
        parts.push(text);
        if (data.includes(0)) parts.push(wide.decode(data), wide.decode(data.subarray(1)));
        // Text can be written as hexadecimal, or as separate pieces of one word.
        parts.push(...(text.match(/<[0-9a-f\s]{4,}>/gi) ?? []).map((hex) => { const clean = hex.replace(/[<>\s]/g, ""); return String.fromCharCode(...(clean.match(/../g) ?? []).slice(0, 5000).map((pair) => parseInt(pair, 16))).replace(/\0/g, ""); }));
        parts.push(...(text.match(/\[[^\]]*\]\s*TJ/g) ?? []).map((line) => (line.match(/\((?:\\.|[^\\)])*\)/g) ?? []).map((piece) => piece.slice(1, -1)).join("")));
      } catch { /* A stream nobody can unpack shows nothing either. */ }
    }
  }
  return parts.join("\n");
}

const DROP_FROM_PAGE = ["Annots", "Metadata", "PieceInfo", "AA", "Thumb", "StructParents", "Tabs", "B", "Trans", "Dur", "LastModified", "TemplateInstantiated", "PresSteps", "VP", "AF", "ID", "PZ", "SeparationInfo"];
const DROP_FROM_ANYTHING = ["Metadata", "PieceInfo", "StructParent", "StructParents", "OC", "OPI", "Alternates", "AF", "LastModified"];

/** Labels inside the drawing code can hold a copy of the words, such as a description for screen readers. */
function dropLabels(lib: Pdflib, pdf: PDFDocument) {
  const change = (bytes: Uint8Array) => rewriteOperations(bytes, ({ operator }) => ["BDC", "BMC", "EMC", "DP", "MP"].includes(operator) ? " " : null);
  const { context } = pdf;
  const name = lib.PDFName.of;
  const contents = new Set<unknown>();
  for (const page of pdf.getPages()) {
    const value = page.node.Contents();
    const pieces: Uint8Array[] = [];
    for (const item of value instanceof lib.PDFArray ? value.asArray().map((_, at) => value.lookup(at)) : [value]) {
      if (item instanceof lib.PDFRawStream) pieces.push(lib.decodePDFRawStream(item).decode());
      else if (item instanceof lib.PDFContentStream) pieces.push(item.getUnencodedContents());
      if (item) contents.add(item);
    }
    const all = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length + 1, 0));
    let at = 0;
    for (const piece of pieces) { all.set(piece, at); at += piece.length; all[at] = 10; at += 1; }
    page.node.set(name("Contents"), context.register(context.flateStream(change(all) ?? all)));
  }
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (contents.has(object)) { context.delete(ref); continue; }
    if (object instanceof lib.PDFRawStream && (object.dict.lookup(name("Subtype")) === name("Form") || object.dict.has(name("PatternType")))) {
      const changed = change(lib.decodePDFRawStream(object).decode());
      if (changed) {
        const dict = object.dict.clone(context);
        for (const key of ["Filter", "DecodeParms", "Length"]) dict.delete(name(key));
        context.assign(ref, lib.PDFRawStream.of(dict, changed));
      }
    }
  }
}

/** Must run before pages are copied. A copied part stays in the new file even when nothing points to it. */
function dropExtras(lib: Pdflib, pdf: PDFDocument) {
  const name = lib.PDFName.of;
  for (const page of pdf.getPages()) for (const key of DROP_FROM_PAGE) page.node.delete(name(key));
  for (const [, object] of pdf.context.enumerateIndirectObjects()) {
    const dict = object instanceof lib.PDFStream ? object.dict : object instanceof lib.PDFDict ? object : null;
    if (!dict) continue;
    for (const key of DROP_FROM_ANYTHING) dict.delete(name(key));
    const resources = dict.lookup(name("Resources"));
    if (resources instanceof lib.PDFDict) resources.delete(name("Properties"));
  }
}

/**
 * Removes what is under the marked areas and builds a new file from the pages
 * only. The result is opened and searched before anyone gets it. Any doubt
 * about a page turns that page into a picture; any doubt after that stops the job.
 */
export async function redactPdf(bytes: Uint8Array, areas: Area[], method: RedactMethod, engines: RedactEngines, signal: AbortSignal, onProgress: (done: number, total: number) => void): Promise<RedactResult> {
  const lib = await import("pdf-lib");
  const { PDFDocument, PDFName } = lib;
  const marked = [...new Set(areas.map(({ page }) => page))].sort((a, b) => a - b);
  const source = await loadEditablePdf(bytes);
  // Optional layers can hide text that no preview shows.
  const layers = source.catalog.has(PDFName.of("OCProperties"));
  const total = source.getPageCount();
  const steps = marked.length + 4;

  // Form answers and comments become page content, so they are removed the same way.
  await completeAppearances(source);
  await flattenInto(source, { fields: true, comments: true }, signal, () => {});
  for (const page of source.getPages()) page.node.delete(PDFName.of("Annots"));
  const flat = new Uint8Array(await source.save({ updateFieldAppearances: false }));
  onProgress(1, steps);

  const before = await engines.open(flat, signal);
  const targets = new Set<string>();
  let current: Uint8Array = flat;
  const pictures = new Set<number>(layers ? Array.from({ length: total }, (_, at) => at + 1) : method === "picture" ? marked : []);
  const images = new Map<number, Uint8Array>();
  try {
    for (const number of marked) {
      const mine = areas.filter(({ page }) => page === number);
      for (const { text, letters } of await lettersOn(before.document, number)) {
        const covered = letters.filter((letter) => mine.some((area) => inside(letter, area)));
        if (!covered.length) continue;
        // The covered words, not the whole line they are on.
        for (const word of covered.map((letter) => letter.text).join("").split(/\s+/)) if (squash(word).length >= 4) targets.add(squash(word));
        if (covered.length === letters.length && squash(text).length >= 4) targets.add(squash(text));
      }
    }
    if (pictures.size < total && marked.some((page) => !pictures.has(page))) {
      const places = areas.filter(({ page }) => !pictures.has(page)).map(({ page, rect }) => {
        const frame = pageFrame(source.getPage(page - 1));
        const a = frame.toPdf(rect.x * frame.width, (1 - rect.y) * frame.height);
        const b = frame.toPdf((rect.x + rect.width) * frame.width, (1 - rect.y - rect.height) * frame.height);
        return { page, left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.max(a.y, b.y), bottom: Math.min(a.y, b.y) };
      });
      current = await engines.removeContent(flat, places, signal);
      const after = await engines.open(current, signal);
      try {
        for (const [index, number] of marked.entries()) {
          await breathe(signal);
          if (pictures.has(number)) continue;
          const mine = areas.filter(({ page }) => page === number);
          const left = (await lettersOn(after.document, number)).flatMap(({ letters }) => letters).some((letter) => letter.text.trim() && mine.some((area) => inside(letter, area, 0.0005)));
          if (left) pictures.add(number);
          onProgress(2 + index, steps);
        }
      } finally { after.close(); }
    }
    for (const number of pictures) {
      signal.throwIfAborted();
      images.set(number, await engines.picture(before.document, number, areas.filter(({ page }) => page === number), signal));
    }
  } finally { before.close(); }

  // A new file: no earlier versions, details, attachments, scripts, bookmarks or links.
  const cleaned = await loadEditablePdf(current);
  dropExtras(lib, cleaned);
  const output = await PDFDocument.create({ updateMetadata: false });
  const kept = Array.from({ length: total }, (_, at) => at).filter((at) => !images.has(at + 1));
  const copies = await output.copyPages(cleaned, kept);
  for (let at = 0; at < total; at += 1) {
    const picture = images.get(at + 1);
    if (picture) {
      const { width, height } = pageFrame(source.getPage(at));
      output.addPage([width, height]).drawImage(await output.embedJpg(picture), { x: 0, y: 0, width, height });
    } else {
      output.addPage(copies.shift()!);
    }
  }
  await output.flush();
  dropLabels(lib, output);
  // Copied once more, so only parts that a page uses are left.
  const final = await PDFDocument.create({ updateMetadata: false });
  for (const page of await final.copyPages(output, output.getPageIndices())) final.addPage(page);
  const result = new Uint8Array(await final.save({ updateFieldAppearances: false }));
  onProgress(steps - 1, steps);

  // Proof, from the finished file.
  const check = await engines.open(result, signal);
  const elsewhere = new Set<number>();
  let visible = "";
  try {
    if (check.document.numPages !== total) throw new RedactFailed();
    for (let number = 1; number <= total; number += 1) {
      if (number % 10 === 0) await breathe(signal);
      const found = await lettersOn(check.document, number);
      const mine = areas.filter(({ page }) => page === number);
      if (found.some(({ letters }) => letters.some((letter) => letter.text.trim() && mine.some((area) => inside(letter, area, 0.0005))))) throw new RedactFailed();
      const text = squash(found.map((item) => item.text).join(""));
      visible += text;
      if ([...targets].some((target) => text.includes(target))) elsewhere.add(number);
    }
  } finally { check.close(); }
  const stored = squash(everythingIn(lib, await loadEditablePdf(result)));
  // Words that remain only where nobody can see them would be a leak.
  if ([...targets].some((target) => stored.includes(target) && !visible.includes(target))) throw new RedactFailed();
  onProgress(steps, steps);
  return { blob: new Blob([result as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), pictures: [...pictures].sort((a, b) => a - b), elsewhere: [...elsewhere], layers };
}
