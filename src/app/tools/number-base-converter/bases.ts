// Prefix and separator rules adapted from Delphi Tools (0BSD).
export const commonBases = [
  { base: 10, name: "Decimal", prefix: "" },
  { base: 16, name: "Hexadecimal", prefix: "0x" },
  { base: 2, name: "Binary", prefix: "0b" },
  { base: 8, name: "Octal", prefix: "0o" },
] as const;
export const MAX_DIGITS = 256;
const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

export function baseLabel(base: number) {
  const known = commonBases.find((entry) => entry.base === base);
  return known ? `${known.name} (base ${base})` : `Base ${base}`;
}

/** Reads a whole number. Spaces, underscores and apostrophes may separate digits. */
export function parseNumber(text: string, base: number): { value: bigint; base: number } {
  let body = text.trim().toLowerCase().replace(/−/g, "-").replace(/[\s_']/g, "");
  const negative = body.startsWith("-");
  body = body.replace(/^[+-]/, "");
  // In bases above 10, a prefix can also be ordinary digits, so only a matching prefix is removed there.
  const prefixed = commonBases.find((entry) => entry.prefix && body.startsWith(entry.prefix) && (base <= 10 || base === entry.base));
  if (prefixed) {
    base = prefixed.base;
    body = body.slice(2);
  }
  if (!body) throw new Error("Enter at least one digit.");
  if (/[.,]/.test(body)) throw new Error("Enter a whole number, without a decimal point or commas.");
  if (body.length > MAX_DIGITS) throw new Error(`Use up to ${MAX_DIGITS} digits.`);
  let value = BigInt(0);
  for (const char of body) {
    const digit = DIGITS.indexOf(char);
    if (digit < 0 || digit >= base) {
      const highest = DIGITS[base - 1].toUpperCase();
      throw new Error(`"${char.toUpperCase()}" is not a digit in ${baseLabel(base).toLowerCase()}. Use 0 to ${base > 10 ? `9 and A${base > 11 ? ` to ${highest}` : ""}` : highest}.`);
    }
    value = value * BigInt(base) + BigInt(digit);
  }
  return { value: negative ? -value : value, base };
}

export const formatNumber = (value: bigint, base: number) => value.toString(base).toUpperCase();

/** Groups digits from the right so that long numbers are easier to read. */
export function groupDigits(text: string, base: number) {
  const size = base === 2 || base === 16 ? 4 : 3;
  const [, sign, digits] = /^(-?)(.*)$/.exec(text)!;
  const first = digits.length % size;
  return sign + [first ? digits.slice(0, first) : "", ...(digits.slice(first).match(new RegExp(`.{${size}}`, "g")) ?? [])].filter(Boolean).join(" ");
}
