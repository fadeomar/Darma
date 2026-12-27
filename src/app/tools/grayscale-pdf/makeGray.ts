import type { PDFArray, PDFDict, PDFDocument, PDFObject, PDFRef, PDFStream } from "pdf-lib";
import { rewriteOperations } from "@/features/pdf/contentStream";
import { breathe, loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";

type Pdflib = typeof import("pdf-lib");
type Space = "gray" | "rgb" | "cmyk" | "other" | "unknown";

const short = (value: number) => String(Math.round(Math.max(0, Math.min(1, value)) * 10000) / 10000);
const fromRgb = ([r, g, b]: number[]) => 0.299 * r + 0.587 * g + 0.114 * b;
/** The conversion given in the PDF standard (10.4.2.2). */
const fromCmyk = ([c, m, y, k]: number[]) => 1 - Math.min(1, 0.3 * c + 0.59 * m + 0.11 * y + k);
const RGB_CODE = "0.114 mul exch 0.587 mul add exch 0.299 mul add";
const CMYK_CODE = "4 1 roll 0.11 mul exch 0.59 mul add exch 0.3 mul add add dup 1 gt {pop 1} if 1 exch sub";

/**
 * Changes the colours themselves, so text stays text and drawings stay sharp.
 * Pictures and gradients keep their data and get a colour rule with one result: grey.
 */
class GrayConverter {
  /** Colour kinds we do not know how to change. */
  left = 0;
  private rules = new Map<Space, PDFArray>();
  private done = new Map<PDFObject, PDFObject>();

  constructor(private lib: Pdflib, private pdf: PDFDocument) {}

  private name(value: string) { return this.lib.PDFName.of(value); }

  private calculator(domain: number, code: string) {
    const dict = this.pdf.context.obj({ FunctionType: 4, Domain: Array.from({ length: domain }, () => [0, 1]).flat(), Range: [0, 1] });
    const bytes = Uint8Array.from(`{${code}}`, (char) => char.charCodeAt(0));
    return this.pdf.context.register(this.lib.PDFRawStream.of(dict as PDFDict, bytes));
  }

  private rule(kind: "rgb" | "cmyk") {
    let rule = this.rules.get(kind);
    if (!rule) {
      const names = kind === "rgb" ? ["DarmaRed", "DarmaGreen", "DarmaBlue"] : ["DarmaCyan", "DarmaMagenta", "DarmaYellow", "DarmaBlack"];
      rule = this.pdf.context.obj(["DeviceN", names, "DeviceGray"]) as unknown as PDFArray;
      rule.push(this.calculator(names.length, kind === "rgb" ? RGB_CODE : CMYK_CODE));
      this.rules.set(kind, rule);
    }
    return rule;
  }

  kind(space: PDFObject | undefined): Space {
    const { PDFArray, PDFName, PDFNumber, PDFStream } = this.lib;
    if (!space) return "unknown";
    const first = space instanceof PDFArray ? space.lookup(0) : space;
    const name = first instanceof PDFName ? first.decodeText() : "";
    if (["DeviceGray", "G", "CalGray"].includes(name)) return "gray";
    if (["DeviceRGB", "RGB", "CalRGB"].includes(name)) return "rgb";
    if (["DeviceCMYK", "CMYK"].includes(name)) return "cmyk";
    if (name === "ICCBased" && space instanceof PDFArray) {
      const profile = space.lookup(1);
      const count = profile instanceof PDFStream ? profile.dict.lookup(this.name("N")) : undefined;
      const parts = count instanceof PDFNumber ? count.asNumber() : 0;
      return parts === 1 ? "gray" : parts === 3 ? "rgb" : parts === 4 ? "cmyk" : "other";
    }
    return "other";
  }

  /** A tint rule that ends in grey instead of a colour. */
  private grayFunction(source: PDFObject | undefined, kind: "rgb" | "cmyk"): PDFObject | null {
    const { PDFArray, PDFDict, PDFNumber, PDFStream, PDFRawStream, decodePDFRawStream } = this.lib;
    const mix = kind === "rgb" ? fromRgb : fromCmyk;
    const parts = kind === "rgb" ? 3 : 4;
    const dict = source instanceof PDFStream ? source.dict : source instanceof PDFDict ? source : null;
    const type = dict?.lookup(this.name("FunctionType"));
    if (!dict || !(type instanceof PDFNumber)) return null;
    const list = (key: string) => {
      const value = dict.lookup(this.name(key));
      return value instanceof PDFArray ? value.asArray().map((_, at) => { const item = value.lookup(at); return item instanceof PDFNumber ? item.asNumber() : 0; }) : null;
    };
    const { context } = this.pdf;
    if (type.asNumber() === 2) {
      const next = dict.clone(context);
      next.set(this.name("C0"), context.obj([mix(list("C0") ?? [])]));
      next.set(this.name("C1"), context.obj([mix(list("C1") ?? [])]));
      next.delete(this.name("Range"));
      return context.register(next);
    }
    if (type.asNumber() === 3) {
      const functions = dict.lookup(this.name("Functions"));
      if (!(functions instanceof PDFArray)) return null;
      const next = dict.clone(context);
      const changed = functions.asArray().map((_, at) => this.grayFunction(functions.lookup(at), kind));
      if (changed.some((item) => !item)) return null;
      next.set(this.name("Functions"), context.obj(changed as PDFObject[]));
      next.delete(this.name("Range"));
      return context.register(next);
    }
    if (!(source instanceof PDFRawStream)) return null;
    const data = decodePDFRawStream(source).decode();
    if (type.asNumber() === 4) {
      const text = new TextDecoder("latin1").decode(data).trim().replace(/^\{/, "").replace(/\}$/, "");
      return this.calculator((list("Domain") ?? [0, 1]).length / 2, `${text} ${kind === "rgb" ? RGB_CODE : CMYK_CODE}`);
    }
    const bits = dict.lookup(this.name("BitsPerSample"));
    if (type.asNumber() === 0 && bits instanceof PDFNumber && bits.asNumber() === 8) {
      const decode = list("Decode") ?? list("Range") ?? [];
      const samples = new Uint8Array(Math.floor(data.length / parts));
      samples.forEach((_, at) => {
        const color = Array.from({ length: parts }, (__, part) => {
          const [low, high] = [decode[part * 2] ?? 0, decode[part * 2 + 1] ?? 1];
          return low + data[at * parts + part] / 255 * (high - low);
        });
        samples[at] = Math.round(mix(color) * 255);
      });
      const next = dict.clone(context);
      for (const key of ["Filter", "DecodeParms", "Decode", "Length"]) next.delete(this.name(key));
      next.set(this.name("Range"), context.obj([0, 1]));
      return context.register(PDFRawStream.of(next, samples));
    }
    return null;
  }

  /** The same colour space, giving grey. Null when nothing needs to change. */
  space(source: PDFObject | undefined): PDFObject | null {
    const { PDFArray, PDFName } = this.lib;
    if (!source) return null;
    const kind = this.kind(source);
    if (kind === "gray" || kind === "unknown") return null;
    if (kind === "rgb" || kind === "cmyk") return this.rule(kind);
    const known = this.done.get(source);
    if (known) return known === source ? null : known;
    let result: PDFObject | null = null;
    if (source instanceof PDFArray) {
      const name = source.lookup(0);
      const type = name instanceof PDFName ? name.decodeText() : "";
      if (type === "Indexed" || type === "I" || type === "Pattern") {
        const base = this.space(source.lookup(1));
        if (base) {
          const next = source.clone(this.pdf.context);
          next.set(1, base);
          result = next;
        }
      } else if (type === "Separation" || type === "DeviceN") {
        const alternate = this.kind(source.lookup(2));
        if (alternate === "rgb" || alternate === "cmyk") {
          const tint = this.grayFunction(source.lookup(3), alternate);
          if (tint) {
            const next = source.clone(this.pdf.context);
            next.set(2, this.name("DeviceGray"));
            next.set(3, tint);
            result = next;
          } else this.left += 1;
        } else if (alternate !== "gray") this.left += 1;
      } else this.left += 1;
    }
    this.done.set(source, result ?? source);
    return result;
  }

  code(bytes: Uint8Array, resources: PDFDict | undefined) {
    const { PDFDict } = this.lib;
    const spaces = resources?.lookup(this.name("ColorSpace"));
    const lookup = (operand: string): PDFObject | undefined => {
      const name = operand.slice(1);
      if (/^(Device(Gray|RGB|CMYK)|G|RGB|CMYK|Pattern)$/.test(name)) return this.name(name);
      return spaces instanceof PDFDict ? spaces.lookup(this.name(name)) : undefined;
    };
    let now: { fill: Space; stroke: Space } = { fill: "unknown", stroke: "unknown" };
    const saved: Array<typeof now> = [];
    return rewriteOperations(bytes, ({ operator, operands }) => {
      const values = operands.map(Number);
      const numeric = operands.length > 0 && values.every(Number.isFinite);
      switch (operator) {
        case "q": saved.push({ ...now }); return null;
        case "Q": now = saved.pop() ?? now; return null;
        case "g": now.fill = "gray"; return null;
        case "G": now.stroke = "gray"; return null;
        case "rg": case "RG": case "k": case "K": {
          const fill = operator === "rg" || operator === "k";
          now[fill ? "fill" : "stroke"] = "gray";
          return `${short((operator.toLowerCase() === "rg" ? fromRgb : fromCmyk)(values))} ${fill ? "g" : "G"}`;
        }
        case "cs": case "CS": {
          const target = operator === "cs" ? "fill" : "stroke";
          const kind = this.kind(lookup(operands[0] ?? "/"));
          now[target] = kind;
          // A new colour space starts at black.
          return kind === "rgb" || kind === "cmyk" ? `0 ${operator === "cs" ? "g" : "G"}` : null;
        }
        case "sc": case "scn": case "SC": case "SCN": {
          const target = operator[0] === "s" ? "fill" : "stroke";
          const kind = now[target] === "unknown" ? values.length === 3 ? "rgb" : values.length === 4 ? "cmyk" : "gray" : now[target];
          if (!numeric || (kind !== "rgb" && kind !== "cmyk")) return null;
          return `${short((kind === "rgb" ? fromRgb : fromCmyk)(values))} ${target === "fill" ? "g" : "G"}`;
        }
        case "BI": {
          const at = operands.findIndex((item) => item === "/CS" || item === "/ColorSpace");
          if (at >= 0 && !["/G", "/DeviceGray"].includes(operands[at + 1])) this.left += 1;
          return null;
        }
        default: return null;
      }
    });
  }

  private stream(stream: PDFStream) {
    const { PDFContentStream, PDFRawStream, decodePDFRawStream } = this.lib;
    if (stream instanceof PDFRawStream) return decodePDFRawStream(stream).decode();
    return stream instanceof PDFContentStream ? stream.getUnencodedContents() : new Uint8Array();
  }

  page(page: ReturnType<PDFDocument["getPage"]>) {
    const { PDFArray, PDFStream } = this.lib;
    const contents = page.node.Contents();
    const streams = contents instanceof PDFArray ? contents.asArray().map((_, at) => contents.lookup(at)) : [contents];
    const pieces = streams.filter((item): item is PDFStream => item instanceof PDFStream).map((item) => this.stream(item));
    const all = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length + 1, 0));
    let at = 0;
    // Split between any two words, so they are joined with a space.
    for (const piece of pieces) { all.set(piece, at); at += piece.length; all[at] = 10; at += 1; }
    const changed = this.code(all, page.node.Resources());
    if (changed) page.node.set(this.name("Contents"), this.pdf.context.register(this.pdf.context.flateStream(changed)));
  }

  /** Everything pages draw from: pictures, gradients, patterns, stamps and comments. */
  async parts(signal: AbortSignal) {
    const { PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef: Ref, PDFStream } = this.lib;
    const { context } = this.pdf;
    const seen = new Set<PDFDict>();
    const drawings = new Set<PDFObject>();
    const visit = (dict: PDFDict) => {
      if (seen.has(dict)) return;
      seen.add(dict);
      const space = dict.lookup(this.name("ColorSpace"));
      const type = dict.lookup(this.name("Subtype"));
      if (space instanceof PDFDict) {
        for (const [key] of space.entries()) {
          const gray = this.space(space.lookup(key));
          // Plain colours are changed in the code, where the first colour also matters.
          if (gray && this.kind(space.lookup(key)) === "other") space.set(key, gray);
        }
      } else if (space) {
        const gray = this.space(space);
        if (gray) dict.set(this.name("ColorSpace"), gray);
      } else if (type === PDFName.of("Image") && dict.lookup(this.name("Filter")) === PDFName.of("JPXDecode")) this.left += 1;
      const glyphs = dict.lookup(this.name("CharProcs"));
      if (glyphs instanceof PDFDict) for (const [, ref] of glyphs.entries()) if (ref instanceof Ref) drawings.add(ref);
      for (const [, value] of dict.entries()) if (value instanceof PDFDict) visit(value);
    };
    const objects = context.enumerateIndirectObjects();
    for (const [index, [ref, object]] of objects.entries()) {
      if (index % 500 === 0) await breathe(signal);
      const dict = object instanceof PDFStream ? object.dict : object instanceof PDFDict ? object : null;
      if (!dict || dict.lookup(this.name("FunctionType"))) continue;
      const pattern = dict.lookup(this.name("PatternType"));
      if (object instanceof PDFStream && (dict.lookup(this.name("Subtype")) === PDFName.of("Form") || (pattern instanceof PDFNumber && pattern.asNumber() === 1))) drawings.add(ref);
      visit(dict);
    }
    for (const ref of drawings) {
      const stream = context.lookup(ref);
      if (!(stream instanceof PDFStream)) continue;
      const resources = stream.dict.lookup(this.name("Resources"));
      const changed = this.code(this.stream(stream), resources instanceof PDFDict ? resources : undefined);
      if (!changed) continue;
      const next = stream.dict.clone(context);
      for (const key of ["Filter", "DecodeParms", "Length"]) next.delete(this.name(key));
      context.assign(ref as PDFRef, PDFRawStream.of(next, changed));
    }
  }
}

/** `pages` empty means all of them. */
export async function makeGray(bytes: ArrayBuffer | Uint8Array, pages: number[], signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const lib = await import("pdf-lib");
  const pdf = await loadEditablePdf(bytes);
  const converter = new GrayConverter(lib, pdf);
  const total = pdf.getPageCount();
  // Pages first, while the named colours still say what they were.
  for (let index = 0; index < total; index += 1) {
    if (index % 10 === 0) await breathe(signal);
    converter.page(pdf.getPage(index));
    onProgress(index + 1, total + 1);
  }
  await converter.parts(signal);
  if (!pages.length || pages.length === total) return { blob: await pdfBlob(pdf), left: converter.left };

  // Pages can share pictures, so the grey pages are placed in a copy of the coloured file.
  const original = await loadEditablePdf(bytes);
  const output = await lib.PDFDocument.create();
  const chosen = new Set(pages);
  const all = Array.from({ length: total }, (_, index) => index);
  const [gray, color] = [await output.copyPages(pdf, all.filter((at) => chosen.has(at + 1))), await output.copyPages(original, all.filter((at) => !chosen.has(at + 1)))];
  for (const at of all) output.addPage((chosen.has(at + 1) ? gray : color).shift()!);
  return { blob: await pdfBlob(output), left: converter.left };
}
