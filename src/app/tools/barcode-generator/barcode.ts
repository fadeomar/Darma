export const formats = {
  code128: { name: "Code 128", sample: "INV-1042" },
  code39: { name: "Code 39", sample: "SKU-200" },
  ean13: { name: "EAN-13", sample: "590123412345" },
  upca: { name: "UPC-A", sample: "03600029145" },
} as const;

export type BarcodeFormat = keyof typeof formats;
export const MAX_BATCH = 25;

// Weighted modulo 10 check digit adapted from Delphi Tools (0BSD).
function checkDigit(digits: string) {
  let sum = 0;
  for (let index = 0; index < digits.length; index++) {
    sum += (digits.charCodeAt(index) - 48) * ((digits.length - index) % 2 === 1 ? 3 : 1);
  }
  return String((10 - sum % 10) % 10);
}

export function normalizeBarcode(value: string, format: BarcodeFormat): string {
  if (!value || !value.trim()) throw new Error("Enter a value.");
  if (format === "ean13" || format === "upca") {
    const payloadLength = format === "ean13" ? 12 : 11;
    if (!/^\d+$/.test(value) || value.length < payloadLength || value.length > payloadLength + 1) {
      throw new Error(`Enter ${payloadLength} digits, or ${payloadLength + 1} digits including the check digit.`);
    }
    const payload = value.slice(0, payloadLength);
    const digit = checkDigit(payload);
    if (value.length === payloadLength + 1 && !value.endsWith(digit)) {
      throw new Error(`The check digit should be ${digit}.`);
    }
    return payload + digit;
  }

  if (value.length > 80) throw new Error("Use up to 80 characters.");
  if (format === "code39" && !/^[A-Z0-9. $/+%-]+$/.test(value)) {
    throw new Error("Code 39 accepts uppercase A–Z, digits, spaces and the symbols - . $ / + %.");
  }
  if ([...value].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) > 126)) {
    throw new Error("Code 128 here accepts printable ASCII characters.");
  }
  return value;
}

export function parseBarcodeLines(text: string, format: BarcodeFormat, batch: boolean) {
  if (text.length > 3000) throw new Error("Use up to 3,000 characters in a batch.");
  const lines = (batch ? text.split(/\r?\n/) : [text]).map((value, index) => ({ value, line: index + 1 }))
    .filter((entry) => entry.value.trim());
  if (lines.length > MAX_BATCH) throw new Error("Use up to 25 nonempty lines.");
  return lines.map(({ value, line }) => {
    try {
      return normalizeBarcode(value, format);
    } catch (failure) {
      if (!batch || !(failure instanceof Error)) throw failure;
      throw new Error(`Line ${line}: ${failure.message}`);
    }
  });
}

function luminance(value: string) {
  const channels = [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function checkColors(bar: string, background: string) {
  if (!/^#[a-f\d]{6}$/i.test(bar) || !/^#[a-f\d]{6}$/i.test(background)
    || (luminance(background) + 0.05) / (luminance(bar) + 0.05) < 4.5) {
    throw new Error("Choose dark bars on a lighter background with stronger contrast.");
  }
}
