import { expect, it } from "vitest";
import { letters, spell, spelledText } from "./alphabet";

it("has one official word for each letter", () => {
  expect(Object.keys(letters).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  expect([letters.A, letters.J, letters.X]).toEqual(["Alfa", "Juliett", "X-ray"]);
});

it("spells letters, numbers, spaces and symbols, with optional capitals", () => {
  expect(spelledText(spell("aB 7-é", false))).toBe("Alfa, Bravo, Space, Seven, Hyphen, Echo with an accent");
  expect(spelledText(spell("aB", true))).toBe("Alfa, Capital Bravo");
  expect(spell("م", false)).toEqual([{ char: "م", word: null }]);
});
