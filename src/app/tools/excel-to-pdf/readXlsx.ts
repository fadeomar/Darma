import { all, attribute, child, OfficeError, openOffice, readRelations, readXml } from "@/features/pdf/office";

export type WorkSheet = {
  name: string;
  rows: string[][];
  rightToLeft: boolean;
  hidden: boolean;
  /** Rows and columns hidden in the spreadsheet. They are left out. */
  hiddenParts: boolean;
  /** Row positions after which the spreadsheet starts a new page. */
  breaks: number[];
  /** Formulas saved without a result. */
  unsolved: number;
};
export type WorkBook = { sheets: WorkSheet[]; charts: boolean };
export const MAX_CELLS = 60_000;

const BUILT_IN: Record<number, string> = {
  0: "General", 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 9: "0%", 10: "0.00%", 11: "0.00E+00", 12: "# ?/?", 13: "# ??/??",
  14: "dd/mm/yyyy", 15: "d-mmm-yy", 16: "d-mmm", 17: "mmm-yy", 18: "h:mm AM/PM", 19: "h:mm:ss AM/PM", 20: "h:mm", 21: "h:mm:ss", 22: "dd/mm/yyyy h:mm",
  37: "#,##0;(#,##0)", 38: "#,##0;(#,##0)", 39: "#,##0.00;(#,##0.00)", 40: "#,##0.00;(#,##0.00)", 45: "mm:ss", 46: "[h]:mm:ss", 47: "mm:ss.0", 49: "@",
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Splits a format into quoted words, colours, currency signs and patterns. */
const tokens = (format: string) => format.match(/"[^"]*"|\\.|_.|\*.|\[[^\]]*\]|AM\/PM|A\/P|General|y+|m+|d+|h+|s+(?:\.0+)?|E[+-]0+|[#0?.,%/ @]+|./gi) ?? [];
const isDate = (format: string) => tokens(format).some((token) => /^(y+|d+|h+|s+(\.0+)?|\[[hms]+\])$/i.test(token) || /^m+$/i.test(token));
/** What a token always shows, or null when it is part of the pattern. */
function fixed(token: string) {
  if (token[0] === '"') return token.slice(1, -1);
  if (token[0] === "\\") return token[1];
  if (token[0] === "_") return " ";
  if (token[0] === "*") return "";
  if (token[0] === "[") return /^\[\$([^\-\]]*)/.exec(token)?.[1] ?? "";
  return null;
}

function general(value: number) {
  if (Number.isInteger(value) && Math.abs(value) < 1e11) return String(value);
  const text = String(Number(value.toPrecision(10)));
  return text;
}

function formatDate(value: number, format: string, from1904: boolean) {
  const parts = tokens(format);
  const seconds = Math.round((value + (from1904 ? 1462 : 0)) * 86400);
  // Excel counts a 29 February 1900 that never happened.
  const date = new Date((seconds - (seconds < 60 * 86400 ? 25568 : 25569) * 86400) * 1000);
  const half = parts.some((token) => /^(AM\/PM|A\/P)$/i.test(token));
  const pad = (number: number, length: number) => String(number).padStart(length, "0");
  return parts.map((token, at) => {
    const lower = token.toLowerCase();
    if (/^\[h+\]$/.test(lower)) return String(Math.floor(seconds / 3600));
    if (/^\[m+\]$/.test(lower)) return String(Math.floor(seconds / 60));
    if (/^\[s+\]$/.test(lower)) return String(seconds);
    const plain = fixed(token);
    if (plain !== null) return plain;
    if (/^y+$/.test(lower)) return lower.length > 2 ? String(date.getUTCFullYear()) : pad(date.getUTCFullYear() % 100, 2);
    if (/^d+$/.test(lower)) return lower.length > 2 ? lower.length > 3 ? DAYS[date.getUTCDay()] : DAYS[date.getUTCDay()].slice(0, 3) : pad(date.getUTCDate(), lower.length);
    if (/^h+$/.test(lower)) { const hour = date.getUTCHours(); return pad(half ? hour % 12 || 12 : hour, lower.length); }
    if (/^s+/.test(lower)) return pad(date.getUTCSeconds(), Math.min(2, lower.split(".")[0].length));
    if (/^m+$/.test(lower)) {
      // Minutes when next to hours or seconds.
      const before = parts.slice(0, at).reverse().find((item) => /^(\[?[hsyd]+\]?)$/i.test(item));
      const after = parts.slice(at + 1).find((item) => /^([hsyd]+)/i.test(item) && fixed(item) === null);
      if (/^\[?h/i.test(before ?? "") || /^s/i.test(after ?? "")) return pad(date.getUTCMinutes(), Math.min(2, lower.length));
      const month = date.getUTCMonth();
      return lower.length > 3 ? MONTHS[month] : lower.length === 3 ? MONTHS[month].slice(0, 3) : pad(month + 1, lower.length);
    }
    if (/^am\/pm$/.test(lower)) return date.getUTCHours() < 12 ? "AM" : "PM";
    if (/^a\/p$/.test(lower)) return date.getUTCHours() < 12 ? "A" : "P";
    return token;
  }).join("").trim();
}

/** A stored number as the spreadsheet shows it. Unusual formats fall back to the plain number. */
export function formatNumber(value: number, format: string, from1904 = false): string {
  const sections = format.match(/(?:"[^"]*"|\\.|\[[^\]]*\]|[^;])+/g) ?? ["General"];
  const negative = value < 0 && sections.length > 1;
  const section = value === 0 && sections.length > 2 ? sections[2] : negative ? sections[1] : sections[0];
  if (/^\s*General\s*$/i.test(section) || section === "@") return general(value);
  if (isDate(section)) return value < 0 ? general(value) : formatDate(value, section, from1904);
  const parts = tokens(section);
  const pattern = parts.filter((token) => fixed(token) === null && !/^E[+-]/i.test(token) && /[#0?.,%]/.test(token)).join("").replace(/\s/g, "");
  if (/[/]/.test(pattern)) return general(value);
  if (!pattern) return parts.map((token) => fixed(token) ?? token).join("").trim() || "";
  let number = negative ? Math.abs(value) : value;
  if (pattern.includes("%")) number *= 100;
  const exponent = parts.some((token) => /^E[+-]/i.test(token));
  const decimals = (pattern.split(".")[1] ?? "").match(/[0#?]/g)?.length ?? 0;
  const needed = (pattern.split(".")[1] ?? "").match(/0/g)?.length ?? 0;
  const scale = /,+(?=$|\.|%)/.exec(pattern)?.[0].length ?? 0;
  number /= 1000 ** scale;
  let text: string;
  if (exponent) text = number.toExponential(decimals).replace(/e([+-])(\d)$/, "E$10$2").replace("e", "E");
  else {
    const whole = pattern.split(".")[0].replace(/,+$/, "");
    text = Math.abs(number).toLocaleString("en-GB", { minimumFractionDigits: needed, maximumFractionDigits: decimals, useGrouping: whole.includes(","), minimumIntegerDigits: Math.max(1, Math.min(20, whole.match(/0/g)?.length ?? 1)) });
    if (number < 0 && /[1-9]/.test(text)) text = `-${text}`;
  }
  let placed = false;
  return parts.map((token) => {
    const plain = fixed(token);
    if (plain !== null) return plain;
    if (/^E[+-]/i.test(token)) return "";
    if (/[#0?.,]/.test(token)) {
      const rest = token.includes("%") ? "%" : "";
      if (placed) return rest;
      placed = true;
      return `${/^\s*/.exec(token)![0]}${text}${rest}${/\s*$/.exec(token)![0]}`;
    }
    return /^[-+()$£€¥ :%]$/.test(token.trim() || " ") ? token : "";
  }).join("").trim();
}

function position(reference: string) {
  const [, letters, digits] = /^([A-Z]+)(\d+)$/.exec(reference) ?? [];
  if (!letters) return null;
  return { x: Array.from(letters).reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1, y: Number(digits) - 1 };
}

export async function readXlsx(file: Blob): Promise<WorkBook> {
  const zip = await openOffice(file);
  const path = "xl/workbook.xml";
  const workbook = await readXml(zip, path);
  if (!workbook) throw new OfficeError("not-office");
  const relations = await readRelations(zip, path);
  const from1904 = /^(1|true)$/.test(attribute(all(workbook, "workbookPr")[0], "date1904") ?? "");
  const strings = await readXml(zip, "xl/sharedStrings.xml");
  // Reading aids for Japanese are stored next to the text and are not part of it.
  const textOf = (node: Element) => all(node, "t").filter((item) => item.parentElement?.localName !== "rPh").map((item) => item.textContent ?? "").join("");
  const shared = strings ? all(strings, "si").map(textOf) : [];
  const styles = await readXml(zip, "xl/styles.xml");
  const custom = new Map((styles ? all(styles, "numFmt") : []).map((item) => [Number(attribute(item, "numFmtId")), attribute(item, "formatCode") ?? "General"]));
  const formats = Array.from(styles ? all(styles, "cellXfs")[0]?.children ?? [] : []).map((item) => { const id = Number(attribute(item, "numFmtId") ?? 0); return custom.get(id) ?? BUILT_IN[id] ?? "General"; });

  const sheets: WorkSheet[] = [];
  for (const entry of all(workbook, "sheet")) {
    const target = relations.get(Array.from(entry.attributes).find((item) => item.localName === "id")?.value ?? "");
    const document = target ? await readXml(zip, target) : null;
    if (!document || !all(document, "sheetData").length) continue;
    const hiddenRows = new Set<number>();
    const hiddenColumns = new Set<number>();
    for (const column of all(document, "col")) {
      if (!/^(1|true)$/.test(attribute(column, "hidden") ?? "")) continue;
      for (let at = Number(attribute(column, "min")); at <= Math.min(16384, Number(attribute(column, "max"))); at += 1) hiddenColumns.add(at - 1);
    }
    const cells: Array<{ x: number; y: number; text: string }> = [];
    let unsolved = 0;
    let nextRow = 0;
    for (const row of all(document, "row")) {
      const y = Number(attribute(row, "r") ?? nextRow + 1) - 1;
      nextRow = y + 1;
      if (/^(1|true)$/.test(attribute(row, "hidden") ?? "")) { hiddenRows.add(y); continue; }
      let nextColumn = 0;
      for (const cell of Array.from(row.children)) {
        if (cell.localName !== "c") continue;
        const x = position(attribute(cell, "r") ?? "")?.x ?? nextColumn;
        nextColumn = x + 1;
        if (hiddenColumns.has(x)) continue;
        const kind = attribute(cell, "t") ?? "n";
        const value = child(cell, "v")?.textContent ?? "";
        let text = value;
        if (kind === "s") text = shared[Number(value)] ?? "";
        else if (kind === "inlineStr") text = textOf(cell);
        else if (kind === "b") text = value === "1" ? "TRUE" : "FALSE";
        else if (kind === "n" && value !== "") text = Number.isFinite(Number(value)) ? formatNumber(Number(value), formats[Number(attribute(cell, "s") ?? 0)] ?? "General", from1904) : value;
        if (value === "" && child(cell, "f")) unsolved += 1;
        if (text) cells.push({ x, y, text });
        if (cells.length > MAX_CELLS) throw new OfficeError("too-large");
      }
    }
    // Only the area that has something in it.
    const ys = cells.map((cell) => cell.y);
    const [top, bottom] = [ys.reduce((a, b) => Math.min(a, b), Infinity), ys.reduce((a, b) => Math.max(a, b), -1)];
    const columns = [...new Set(cells.map((cell) => cell.x))].sort((a, b) => a - b);
    const first = columns[0] ?? 0;
    const xs = columns.length ? Array.from({ length: columns.at(-1)! - first + 1 }, (_, at) => first + at).filter((x) => !hiddenColumns.has(x)) : [];
    const shownRows = Array.from({ length: Math.max(0, bottom - top + 1) }, (_, at) => top + at).filter((y) => !hiddenRows.has(y));
    if (xs.length * shownRows.length > MAX_CELLS * 5) throw new OfficeError("too-large");
    const [column, line] = [new Map(xs.map((x, at) => [x, at])), new Map(shownRows.map((y, at) => [y, at]))];
    const rows = shownRows.map(() => Array<string>(xs.length).fill(""));
    for (const { x, y, text } of cells) rows[line.get(y)!][column.get(x)!] = text;
    const manual = all(document, "rowBreaks")[0];
    sheets.push({
      name: attribute(entry, "name") ?? "Sheet", rows, unsolved,
      rightToLeft: /^(1|true)$/.test(attribute(all(document, "sheetView")[0], "rightToLeft") ?? ""),
      hidden: (attribute(entry, "state") ?? "visible") !== "visible", hiddenParts: hiddenRows.size > 0 || hiddenColumns.size > 0,
      breaks: (manual ? all(manual, "brk") : []).flatMap((item) => { const at = line.get(Number(attribute(item, "id")) - 1); return at === undefined ? [] : [at]; }),
    });
  }
  if (!sheets.some((sheet) => sheet.rows.length)) throw new OfficeError("empty");
  return { sheets, charts: Object.keys(zip.files).some((name) => /^xl\/(charts|drawings\/drawing)/.test(name)) };
}
