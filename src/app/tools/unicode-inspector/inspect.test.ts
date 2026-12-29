import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { codePointRows, countFlags, countText, inspect, stripInvisibles } from "./inspect";
import { parseNames } from "./names";

const flags = (text: string) => Object.fromEntries(Object.entries(countFlags(inspect(text))).filter(([, count]) => count));

it("flags hidden characters, direction controls and lookalike letters", () => {
  expect(flags("a\u200bb")).toEqual({ invisible: 1 });
  expect(flags("safe\u202etxt")).toEqual({ bidi: 1 });
  expect(flags("p\u0430ypal")).toEqual({ confusable: 1, mixed: 1 });
  expect(flags("cafe\u0301")).toEqual({ nfc: 1 });
  expect(flags("a\u00a0b")).toEqual({ space: 1 });
});

it.each([["Arabic", "مرحبا بكم"], ["Persian with a joiner", "می\u200cخواهم"], ["Hindi with a joiner", "क्\u200dष"], ["Russian", "Привет мир"], ["an emoji sequence", "👩‍💻 ❤️ 🇵🇸"], ["Japanese", "東京タワーへ行く"]])("leaves ordinary %s text alone", (_name, text) => {
  expect(flags(text)).toEqual({});
  expect(stripInvisibles(text)).toBe(text);
});

it("removes only hidden characters", () => {
  expect(stripInvisibles("\ufeffa\u200bb\u200d می\u200cخواهم 👩‍💻")).toBe("ab می\u200cخواهم 👩‍💻");
});

it("counts characters and names code points from the data file", () => {
  expect(countText("é👩‍💻")).toEqual({ graphemes: 2, codePoints: 4, utf16: 6, utf8: 13 });
  const names = parseNames(readFileSync("public/data/unicode-names.txt", "utf8"));
  expect(names.name(0xe9)).toBe("LATIN SMALL LETTER E WITH ACUTE");
  expect(names.name(0x645)).toBe("ARABIC LETTER MEEM");
  expect(names.block(0x645)).toBe("Arabic");
  expect(names.name(0xac00)).toBe("HANGUL SYLLABLE GA");
  expect(names.name(0x4e00)).toBe("CJK UNIFIED IDEOGRAPH-4E00");
  expect(codePointRows("ab", 0, 2, [], 1)).toHaveLength(1);
});
