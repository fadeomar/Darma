import {
  beginText, closePath, endText, fill, lineTo, moveTo, appendBezierCurve, popGraphicsState, pushGraphicsState,
  rotateDegrees, scale, setFillingRgbColor, setFontAndSize, setTextMatrix, setTextRise, translate,
  PDFHexString, PDFName, PDFOperator, PDFOperatorNames, PDFString, type PDFDocument, type PDFPage, type PDFRef,
} from "pdf-lib";
import type { Font, Subset } from "fontkit";
import type { LoadedFonts } from "./textFonts";
import type { FontKey, ShapedGlyph, ShapedText } from "./textLayout";

type Embedded = {
  font: Font;
  subset: Subset;
  ref: PDFRef;
  /** One code per glyph and meaning: its glyph in the subset, width and text. */
  codes: Array<{ glyph: number; width: number; unicode: number[] }>;
  lookup: Map<string, number>;
};

type Placement = { x: number; y: number; width: number; height: number };

const hex = (value: number) => value.toString(16).padStart(4, "0").toUpperCase();
const utf16 = (codes: number[]) => [...String.fromCodePoint(...codes)].flatMap((char) => char.split("")).map((unit) => hex(unit.charCodeAt(0))).join("");

/** Writes shaped text as real PDF text, embedding only the glyphs used. */
export function createTextWriter(pdf: PDFDocument, { fonts }: LoadedFonts) {
  const embedded = new Map<FontKey, Embedded>();
  const pageFonts = new Map<string, PDFName>();

  function fontEntry(key: FontKey) {
    let entry = embedded.get(key);
    if (!entry) {
      const font = fonts[key].kit;
      // Code 0 is the font's "missing glyph".
      entry = { font, subset: font.createSubset(), ref: pdf.context.nextRef(), codes: [{ glyph: 0, width: 0, unicode: [] }], lookup: new Map() };
      embedded.set(key, entry);
    }
    return entry;
  }

  function codeFor(entry: Embedded, glyph: ShapedGlyph) {
    const id = `${glyph.id}:${glyph.unicode.join(",")}`;
    let code = entry.lookup.get(id);
    if (code === undefined) {
      code = entry.codes.length;
      const source = entry.font.getGlyph(glyph.id);
      entry.codes.push({
        // Returns the glyph's number in the subset, whatever its published types say.
        glyph: entry.subset.includeGlyph(source) as unknown as number,
        width: source.advanceWidth * 1000 / entry.font.unitsPerEm,
        unicode: glyph.unicode,
      });
      entry.lookup.set(id, code);
    }
    return code;
  }

  /** Extra shapes such as separate Arabic dots carry no text, so they are drawn as outlines. */
  function outline(glyph: ShapedGlyph, size: number, baseline: number): PDFOperator[] {
    const font = fonts[glyph.font].kit;
    const unit = size / font.unitsPerEm;
    const px = (value: number) => glyph.x + value * unit;
    const py = (value: number) => baseline + value * unit;
    let x = 0;
    let y = 0;
    const commands = font.getGlyph(glyph.id).path.commands.map(({ command, args }) => {
      if (command === "closePath") return closePath();
      const [a, b, c, d, e, f] = args;
      let operator: PDFOperator;
      if (command === "moveTo") operator = moveTo(px(a), py(b));
      else if (command === "lineTo") operator = lineTo(px(a), py(b));
      else if (command === "bezierCurveTo") operator = appendBezierCurve(px(a), py(b), px(c), py(d), px(e), py(f));
      else operator = appendBezierCurve(
        px(x + (a - x) * 2 / 3), py(y + (b - y) * 2 / 3),
        px(c + (a - c) * 2 / 3), py(d + (b - d) * 2 / 3),
        px(c), py(d),
      );
      [x, y] = args.slice(-2);
      return operator;
    });
    // A space has nothing to fill.
    return commands.length ? [...commands, fill()] : [];
  }

  return {
    draw(page: PDFPage, text: ShapedText, size: number, color: string, placement: Placement, angle: number) {
      const [red, green, blue] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255);
      const operators: PDFOperator[] = [
        pushGraphicsState(),
        translate(placement.x, placement.y),
        rotateDegrees(angle),
        scale(placement.width / text.width, placement.height / text.height),
        setFillingRgbColor(red, green, blue),
      ];
      // One text object per line, glyphs left to right as printed: the usual
      // order in a PDF, which readers turn back into reading order.
      const lines = new Map<number, ShapedGlyph[]>();
      for (const glyph of text.glyphs) {
        const line = lines.get(glyph.line);
        if (line) line.push(glyph);
        else lines.set(glyph.line, [glyph]);
      }
      for (const [line, glyphs] of lines) {
        // PDF's vertical axis points up.
        const baseline = text.height - (line * size * 1.4 + size * 1.05);
        const written = glyphs.filter((glyph) => glyph.unicode.length);
        if (written.length) {
          operators.push(beginText(), setTextMatrix(1, 0, 0, 1, written[0].x, baseline));
          let pen = written[0].x;
          let font: FontKey | null = null;
          let rise = 0;
          let pieces: Array<PDFHexString | number> = [];
          const flush = () => {
            if (pieces.length) operators.push(PDFOperator.of(PDFOperatorNames.ShowTextAdjusted, [pdf.context.obj(pieces)]));
            pieces = [];
          };
          for (const glyph of written) {
            const entry = fontEntry(glyph.font);
            const nextRise = text.height - glyph.y - baseline;
            if (glyph.font !== font || Math.abs(nextRise - rise) > 0.001) {
              flush();
              if (glyph.font !== font) {
                const id = `${page.ref.toString()}/${glyph.font}`;
                let name = pageFonts.get(id);
                if (!name) {
                  name = page.node.newFontDictionary("DarmaText", entry.ref);
                  pageFonts.set(id, name);
                }
                operators.push(setFontAndSize(name, size));
                font = glyph.font;
              }
              operators.push(setTextRise(nextRise));
              rise = nextRise;
            }
            const code = codeFor(entry, glyph);
            const shift = (pen - glyph.x) * 1000 / size;
            if (Math.abs(shift) > 0.01) pieces.push(Math.round(shift * 100) / 100);
            pieces.push(PDFHexString.of(hex(code)));
            pen = glyph.x + entry.codes[code].width * size / 1000;
          }
          flush();
          operators.push(setTextRise(0), endText());
        }
        for (const glyph of glyphs) {
          if (!glyph.unicode.length) operators.push(...outline(glyph, size, text.height - glyph.y));
        }
      }
      operators.push(popGraphicsState());
      page.pushOperators(...operators);
    },

    /** Call once, after all drawing, to write the font objects. */
    finish() {
      const { context } = pdf;
      let serial = 0;
      for (const { font, subset, ref, codes } of embedded.values()) {
        // Subset fonts are named with a six-letter tag.
        const tag = `DRM${String.fromCharCode(65 + serial++)}AA`;
        const name = `${tag}+${font.postscriptName}`;
        const data = subset.encode();
        const units = (value: number) => Math.round(value * 1000 / font.unitsPerEm);
        const file = context.register(context.flateStream(data, { Length1: data.length }));
        const descriptor = context.register(context.obj({
          Type: "FontDescriptor",
          FontName: name,
          Flags: 4,
          FontBBox: [units(font.bbox.minX), units(font.bbox.minY), units(font.bbox.maxX), units(font.bbox.maxY)],
          ItalicAngle: 0,
          Ascent: units(font.ascent),
          Descent: units(font.descent),
          CapHeight: units(font.capHeight || font.ascent),
          StemV: 80,
          FontFile2: file,
        }));
        const glyphMap = new Uint8Array(codes.length * 2);
        codes.forEach(({ glyph }, code) => glyphMap.set([glyph >> 8, glyph & 255], code * 2));
        const descendant = context.register(context.obj({
          Type: "Font",
          Subtype: "CIDFontType2",
          BaseFont: name,
          CIDSystemInfo: { Registry: PDFString.of("Adobe"), Ordering: PDFString.of("Identity"), Supplement: 0 },
          FontDescriptor: descriptor,
          W: [0, codes.map(({ width }) => Math.round(width * 100) / 100)],
          CIDToGIDMap: context.register(context.flateStream(glyphMap)),
        }));
        const entries = codes.flatMap(({ unicode }, code) => unicode.length ? [`<${hex(code)}> <${utf16(unicode)}>`] : []);
        const blocks = Array.from({ length: Math.ceil(entries.length / 100) }, (_, index) => {
          const block = entries.slice(index * 100, index * 100 + 100);
          return `${block.length} beginbfchar\n${block.join("\n")}\nendbfchar`;
        });
        const cmap = [
          "/CIDInit /ProcSet findresource begin", "12 dict begin", "begincmap",
          "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
          "/CMapName /Adobe-Identity-UCS def", "/CMapType 2 def",
          "1 begincodespacerange", "<0000> <FFFF>", "endcodespacerange",
          ...blocks,
          "endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end",
        ].join("\n");
        context.assign(ref, context.obj({
          Type: "Font",
          Subtype: "Type0",
          BaseFont: name,
          Encoding: "Identity-H",
          DescendantFonts: [descendant],
          ToUnicode: context.register(context.flateStream(cmap)),
        }));
      }
    },
  };
}
