import { expect, it } from "vitest";
import { formatNumber, groupDigits, parseNumber } from "./bases";

it("reads prefixes, separators and signs", () => {
  expect(parseNumber("0xFF", 10)).toEqual({ value: BigInt(255), base: 16 });
  expect(parseNumber("-1111_0000", 2).value).toBe(BigInt(-240));
  expect(parseNumber("−12", 10).value).toBe(BigInt(-12));
  // In hexadecimal, 0b1 is made of ordinary digits.
  expect(parseNumber("0b1", 16)).toEqual({ value: BigInt(177), base: 16 });
});

it("converts every base without rounding", () => {
  const large = BigInt("123456789012345678901234567890");
  for (let base = 2; base <= 36; base++) {
    expect(parseNumber(formatNumber(large, base), base).value).toBe(large);
    expect(parseNumber(formatNumber(-large, base), base).value).toBe(-large);
  }
  expect(groupDigits("-11110000", 2)).toBe("-1111 0000");
  expect(groupDigits("1234567", 10)).toBe("1 234 567");
});

it.each([["12.5", 10, /whole number/], ["129", 8, /"9" is not a digit in octal/], ["2", 2, /Use 0 to 1/], ["G", 16, /A to F/], ["B", 11, /9 and A\./], ["-", 10, /at least one digit/], ["1".repeat(257), 10, /256 digits/]] as const)("explains why %s in base %i is not valid", (text, base, message) => {
  expect(() => parseNumber(text, base)).toThrow(message);
});
