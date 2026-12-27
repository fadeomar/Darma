import bidiFactory from "bidi-js";
import type { Font } from "fontkit";

/**
 * Shapes added text once. The editor draws these glyphs as outlines and the
 * export writes the same glyphs as PDF text, so the two cannot disagree.
 */
export type TextAlign = "left" | "center" | "right";
export type TextStyle = { text: string; fontSize: number; color: string; align: TextAlign };
export type FontKey = "latin" | "arabic";
export type ShaperGlyph = { id: number; cluster: number; xAdvance: number; xOffset: number; yOffset: number };
export type TextFont = {
  /** Metrics, outlines and subsetting. */
  kit: Font;
  /** HarfBuzz, which reports which characters each glyph came from. */
  shape: (text: string, rtl: boolean) => ShaperGlyph[];
  path: (id: number) => string;
};
export type TextFonts = Record<FontKey, TextFont>;

/** Position is in points from the block's top left, on the baseline. */
export type ShapedGlyph = { font: FontKey; id: number; x: number; y: number; line: number; unicode: number[]; path: string };
export type ShapedText = { width: number; height: number; glyphs: ShapedGlyph[] };

const bidi = bidiFactory();
const ARABIC = /[\u0600-\u06ff\u0750-\u077f\u0870-\u08ff\ufb50-\ufdff\ufe70-\ufefc]/u;
// Joiners, marks and direction controls stay with the character before them.
const INHERITS = /[\p{M}\u200b-\u200f\u202a-\u202e\u2066-\u2069]/u;

/** Direction of a line, taken from its first letter so mixed text reads correctly. */
export function textDirection(line: string): "rtl" | "ltr" {
  return /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(line.match(/\p{L}/u)?.[0] ?? "") ? "rtl" : "ltr";
}

/** Characters neither bundled font can draw. */
export function unsupportedCharacters(fonts: TextFonts, text: string) {
  return [...new Set([...text].filter((char) => {
    if (char === "\n" || INHERITS.test(char) && !/\p{M}/u.test(char)) return false;
    const code = char.codePointAt(0)!;
    return !fonts.latin.kit.hasGlyphForCodePoint(code) && !fonts.arabic.kit.hasGlyphForCodePoint(code);
  }))];
}

/**
 * Spaces, digits and punctuation next to Arabic use the Arabic font too. Firefox
 * only puts a line back in reading order while the font stays the same.
 */
function fontFor(fonts: TextFonts, char: string, arabicAround: boolean): FontKey {
  const code = char.codePointAt(0)!;
  const neutral = !/\p{L}/u.test(char);
  if ((ARABIC.test(char) || (neutral && arabicAround)) && fonts.arabic.kit.hasGlyphForCodePoint(code)) return "arabic";
  return fonts.latin.kit.hasGlyphForCodePoint(code) ? "latin" : "arabic";
}

type Run = { start: number; end: number; level: number; font: FontKey };

/** Splits a line by direction and font, then puts the runs in visual order. */
function visualRuns(fonts: TextFonts, line: string, base: "rtl" | "ltr"): Run[] {
  const { levels } = bidi.getEmbeddingLevels(line, base);
  const runs: Run[] = [];
  for (let at = 0; at < line.length;) {
    const char = String.fromCodePoint(line.codePointAt(at)!);
    const previous = runs.at(-1);
    const arabicAround = previous ? previous.font === "arabic" : base === "rtl";
    const font = previous && INHERITS.test(char) ? previous.font : fontFor(fonts, char, arabicAround);
    if (previous && previous.level === levels[at] && previous.font === font) previous.end = at + char.length;
    else runs.push({ start: at, end: at + char.length, level: levels[at], font });
    at += char.length;
  }
  const highest = Math.max(0, ...runs.map((run) => run.level));
  for (let level = highest; level > 0; level -= 1) {
    for (let first = 0; first < runs.length; first += 1) {
      if (runs[first].level < level) continue;
      let last = first;
      while (runs[last + 1]?.level >= level) last += 1;
      runs.splice(first, last - first + 1, ...runs.slice(first, last + 1).reverse());
      first = last;
    }
  }
  return runs;
}

/** One line at the origin. */
function shapeLine(fonts: TextFonts, line: string, base: "rtl" | "ltr", size: number) {
  const glyphs: ShapedGlyph[] = [];
  let pen = 0;
  for (const run of visualRuns(fonts, line, base)) {
    const font = fonts[run.font];
    const scale = size / font.kit.unitsPerEm;
    const source = line.slice(run.start, run.end);
    const shaped = font.shape(source, run.level % 2 === 1);
    // A cluster is one or more characters drawn by one or more glyphs. Its text
    // goes on the widest glyph; the others (dots, marks) are shapes only.
    const starts = [...new Set(shaped.map((glyph) => glyph.cluster))].sort((a, b) => a - b);
    const carriers = new Map<number, number>();
    shaped.forEach((glyph, index) => {
      const current = carriers.get(glyph.cluster);
      if (current === undefined || glyph.xAdvance > shaped[current].xAdvance) carriers.set(glyph.cluster, index);
    });
    shaped.forEach((glyph, index) => {
      const text = carriers.get(glyph.cluster) === index
        ? source.slice(glyph.cluster, starts[starts.indexOf(glyph.cluster) + 1] ?? source.length)
        : "";
      const codes = [...text].map((char) => char.codePointAt(0)!);
      // Readers reverse right-to-left text glyph by glyph, so a letter with its
      // marks is stored back to front to come out in typing order.
      if (run.level % 2 === 1) codes.reverse();
      glyphs.push({
        font: run.font,
        id: glyph.id,
        x: pen + glyph.xOffset * scale,
        y: -glyph.yOffset * scale,
        line: 0,
        unicode: codes,
        path: font.path(glyph.id),
      });
      pen += glyph.xAdvance * scale;
    });
  }
  return { glyphs, width: pen };
}

export function shapeText(fonts: TextFonts, { text, fontSize, align }: TextStyle, maxWidth: number): ShapedText {
  const lines = text.split("\n").flatMap((paragraph) => {
    const base = textDirection(paragraph);
    const wrapped: Array<ReturnType<typeof shapeLine>> = [];
    let words = "";
    for (const word of paragraph.split(" ")) {
      const next = words ? `${words} ${word}` : word;
      if (words && shapeLine(fonts, next, base, fontSize).width > maxWidth) {
        wrapped.push(shapeLine(fonts, words, base, fontSize));
        words = word;
      } else {
        words = next;
      }
    }
    wrapped.push(shapeLine(fonts, words, base, fontSize));
    return wrapped;
  });
  const pad = fontSize * 0.2;
  const lineHeight = fontSize * 1.4;
  const widest = Math.max(1, ...lines.map((line) => line.width));
  return {
    width: widest + pad * 2,
    height: lines.length * lineHeight,
    glyphs: lines.flatMap((line, index) => {
      const spare = widest - line.width;
      const left = pad + (align === "left" ? 0 : align === "right" ? spare : spare / 2);
      const baseline = index * lineHeight + fontSize * 1.05;
      return line.glyphs.map((glyph) => ({ ...glyph, line: index, x: glyph.x + left, y: glyph.y + baseline }));
    }),
  };
}
