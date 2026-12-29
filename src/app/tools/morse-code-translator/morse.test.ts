import { expect, it } from "vitest";
import { fromMorse, morse, timings, toMorse } from "./morse";

it("translates every character both ways", () => {
  for (const char of morse.keys()) expect(fromMorse(toMorse(char).text)).toEqual({ text: char, skipped: [] });
  expect(new Set(morse.values()).size).toBe(morse.size);
  expect(toMorse("SOS now").text).toBe("... --- ... / -. --- .--");
});

it("drops accents and reports characters that have no code", () => {
  expect(toMorse("Café")).toEqual({ text: "-.-. .- ..-. .", skipped: [] });
  expect(toMorse("Hi مر 👋")).toEqual({ text: ".... ..", skipped: ["م", "ر", "👋"] });
});

it("reads typed variations and reports unknown codes", () => {
  expect(fromMorse("•••  –––  •••").text).toBe("SOS");
  expect(fromMorse(".-   -...\n-.-.").text).toBe("A B C");
  expect(fromMorse(".- ........")).toEqual({ text: "A\ufffd", skipped: ["........"] });
});

it("times one PARIS and the gap after it as 50 units", () => {
  const total = timings(toMorse("PARIS").text, 20).reduce((sum, step) => sum + step.ms, 0);
  expect(total + 7 * 60).toBeCloseTo(50 * 60);
});
