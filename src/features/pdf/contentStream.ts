/** One instruction in a page's drawing code, with the bytes it covers. */
export type PdfOperation = { operator: string; operands: string[]; start: number; end: number };

const SPACE = new Set([0, 9, 10, 12, 13, 32]);
const DELIMITER = new Set([..."()<>[]{}/%"].map((char) => char.charCodeAt(0)));
const code = (char: string) => char.charCodeAt(0);
const latin = new TextDecoder("latin1");

/**
 * Reads the drawing code of a page. Text and pictures are skipped, not decoded.
 * Inline pictures come back as one "BI" operation, with their settings as operands.
 */
export function* readOperations(bytes: Uint8Array): Generator<PdfOperation> {
  let at = 0;
  const skipSpace = () => {
    for (;;) {
      while (at < bytes.length && SPACE.has(bytes[at])) at += 1;
      if (bytes[at] !== code("%")) return;
      while (at < bytes.length && bytes[at] !== 10 && bytes[at] !== 13) at += 1;
    }
  };
  const word = () => {
    const from = at;
    while (at < bytes.length && !SPACE.has(bytes[at]) && !DELIMITER.has(bytes[at])) at += 1;
    return latin.decode(bytes.subarray(from, at));
  };
  /** One value. Returns null for an operator, which is left unread. */
  const operand = (): string | null => {
    const from = at;
    const first = bytes[at];
    if (first === code("(")) {
      let depth = 0;
      do {
        if (bytes[at] === code("\\")) at += 1;
        else if (bytes[at] === code("(")) depth += 1;
        else if (bytes[at] === code(")")) depth -= 1;
        at += 1;
      } while (depth > 0 && at < bytes.length);
    } else if (first === code("<") && bytes[at + 1] !== code("<")) {
      while (at < bytes.length && bytes[at] !== code(">")) at += 1;
      at += 1;
    } else if (first === code("[") || first === code("<")) {
      const close = first === code("[") ? "]" : ">";
      at += first === code("[") ? 1 : 2;
      for (;;) {
        skipSpace();
        if (at >= bytes.length) break;
        if (bytes[at] === code(close)) { at += close === "]" ? 1 : 2; break; }
        const before = at;
        if (operand() === null) word();
        if (at === before) at += 1;
      }
    } else if (first === code("/")) {
      at += 1;
      word();
    } else if ((first >= 48 && first <= 57) || first === 43 || first === 45 || first === 46) {
      word();
    } else if (DELIMITER.has(first)) {
      // Damaged code. Step over it.
      at += 1;
    } else {
      const text = word();
      if (text !== "true" && text !== "false" && text !== "null") { at = from; return null; }
    }
    return latin.decode(bytes.subarray(from, at));
  };

  let operands: string[] = [];
  let start = -1;
  for (;;) {
    skipSpace();
    if (at >= bytes.length) return;
    if (start < 0) start = at;
    const value = operand();
    if (value !== null) { operands.push(value); continue; }
    const operator = word();
    if (operator === "BI") {
      operands = [];
      for (;;) {
        skipSpace();
        const item = at < bytes.length ? operand() : "";
        if (item === null || item === "") break;
        operands.push(item);
      }
      word(); // ID
      at += 1;
      // The picture ends at EI with space on both sides, followed by code that is not binary.
      while (at < bytes.length) {
        if (bytes[at] === code("E") && bytes[at + 1] === code("I") && SPACE.has(bytes[at - 1]) && (at + 2 >= bytes.length || SPACE.has(bytes[at + 2]))
          && bytes.subarray(at + 2, at + 12).every((byte) => byte < 128 && (byte >= 32 || SPACE.has(byte)))) break;
        at += 1;
      }
      at = Math.min(bytes.length, at + 2);
    }
    yield { operator, operands, start, end: at };
    operands = [];
    start = -1;
  }
}

/** Replaces some instructions and copies every other byte as it is. */
export function rewriteOperations(bytes: Uint8Array, change: (operation: PdfOperation) => string | null): Uint8Array | null {
  const parts: Uint8Array[] = [];
  let from = 0;
  for (const operation of readOperations(bytes)) {
    const text = change(operation);
    if (text === null) continue;
    parts.push(bytes.subarray(from, operation.start), Uint8Array.from(text, (char) => char.charCodeAt(0)));
    from = operation.end;
  }
  if (!parts.length) return null;
  parts.push(bytes.subarray(from));
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let to = 0;
  for (const part of parts) { result.set(part, to); to += part.length; }
  return result;
}
