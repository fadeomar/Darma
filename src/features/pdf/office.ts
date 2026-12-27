// Small readers and writers for the Office formats, which are XML files in a ZIP.
// They cover what these tools offer and nothing else.
import type JSZip from "jszip";
import { textDirection } from "./textLayout";

export const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006";
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/** Also removes characters that XML does not allow. */
export const escapeXml = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function pack(files: Record<string, string>, type: string) {
  const { default: Zip } = await import("jszip");
  const zip = new Zip();
  // A fixed date, so the file does not say when it was made.
  for (const [name, text] of Object.entries(files)) zip.file(name, HEAD + text, { date: new Date(Date.UTC(2000, 0, 1)) });
  return zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: type });
}

const contentTypes = (parts: Array<[string, string]>) => `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${parts.map(([part, type]) => `<Override PartName="${part}" ContentType="${type}"/>`).join("")}</Types>`;
const relations = (items: Array<[string, string]>) => `<Relationships xmlns="${PACKAGE}/relationships">${items.map(([kind, target], at) => `<Relationship Id="rId${at + 1}" Type="${OFFICE}/relationships/${kind}" Target="${target}"/>`).join("")}</Relationships>`;

export type WordParagraph = { text: string; heading?: boolean; pageBreak?: boolean };

export function writeDocx(paragraphs: WordParagraph[]) {
  const body = paragraphs.map(({ text, heading, pageBreak }) => {
    const right = textDirection(text) === "rtl";
    const settings = `${heading ? '<w:pStyle w:val="Heading1"/>' : ""}${pageBreak ? "<w:pageBreakBefore/>" : ""}${right ? "<w:bidi/>" : ""}`;
    const run = text.split("\n").map((line) => `<w:t xml:space="preserve">${escapeXml(line)}</w:t>`).join("<w:br/>");
    return `<w:p>${settings ? `<w:pPr>${settings}</w:pPr>` : ""}<w:r>${right ? "<w:rPr><w:rtl/></w:rPr>" : ""}${run}</w:r></w:p>`;
  }).join("");
  const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const word = "application/vnd.openxmlformats-officedocument.wordprocessingml";
  return pack({
    "[Content_Types].xml": contentTypes([["/word/document.xml", `${word}.document.main+xml`], ["/word/styles.xml", `${word}.styles+xml`]]),
    "_rels/.rels": relations([["officeDocument", "word/document.xml"]]),
    "word/_rels/document.xml.rels": relations([["styles", "styles.xml"]]),
    "word/document.xml": `<w:document ${w}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    "word/styles.xml": `<w:styles ${w}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:style></w:styles>`,
  }, DOCX_TYPE);
}

/** A, B, ... Z, AA. */
export function columnName(index: number) {
  let name = "";
  for (let at = index + 1; at > 0; at = Math.floor((at - 1) / 26)) name = String.fromCharCode(65 + (at - 1) % 26) + name;
  return name;
}

/** A real number only when nothing would be lost, such as the zero at the start of a phone number. */
export function asNumber(text: string): number | null {
  const plain = text.trim();
  if (!/^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(plain)) return null;
  const digits = plain.replace(/,/g, "");
  if (/^-?0\d/.test(digits) || digits.replace(/\D/g, "").length > 15) return null;
  return Number(digits);
}

export type Sheet = { name: string; rows: string[][]; rightToLeft: boolean };

/** Text is always stored as text, so nothing from a PDF can run as a formula. */
export function writeXlsx(sheets: Sheet[]) {
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const used = new Set<string>();
  const names = sheets.map(({ name }) => {
    const base = name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 28) || "Sheet";
    let unique = base;
    for (let copy = 2; used.has(unique.toLowerCase()); copy += 1) unique = `${base} ${copy}`;
    used.add(unique.toLowerCase());
    return unique;
  });
  const files: Record<string, string> = {
    "[Content_Types].xml": contentTypes([["/xl/workbook.xml", `${type}.sheet.main+xml`], ["/xl/styles.xml", `${type}.styles+xml`], ...sheets.map((_, at): [string, string] => [`/xl/worksheets/sheet${at + 1}.xml`, `${type}.worksheet+xml`])]),
    "_rels/.rels": relations([["officeDocument", "xl/workbook.xml"]]),
    "xl/_rels/workbook.xml.rels": relations([...sheets.map((_, at): [string, string] => ["worksheet", `worksheets/sheet${at + 1}.xml`]), ["styles", "styles.xml"]]),
    "xl/workbook.xml": `<workbook xmlns="${main}" xmlns:r="${OFFICE}/relationships"><sheets>${names.map((name, at) => `<sheet name="${escapeXml(name)}" sheetId="${at + 1}" r:id="rId${at + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/styles.xml": `<styleSheet xmlns="${main}"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>`,
  };
  sheets.forEach(({ rows, rightToLeft }, index) => {
    const widths = Array.from({ length: Math.max(1, ...rows.map((row) => row.length)) }, (_, at) => Math.min(60, Math.max(9, ...rows.map((row) => (row[at] ?? "").length + 2))));
    files[`xl/worksheets/sheet${index + 1}.xml`] = `<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"${rightToLeft ? ' rightToLeft="1"' : ""}/></sheetViews><cols>${widths.map((width, at) => `<col min="${at + 1}" max="${at + 1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData>${rows.map((row, y) => `<row r="${y + 1}">${row.map((text, x) => {
      if (!text) return "";
      const number = asNumber(text);
      return number !== null ? `<c r="${columnName(x)}${y + 1}"><v>${number}</v></c>` : `<c r="${columnName(x)}${y + 1}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
    }).join("")}</row>`).join("")}</sheetData></worksheet>`;
  });
  return pack(files, XLSX_TYPE);
}

/** Spreadsheet programs run cells that start with these signs. */
export function writeCsv(rows: string[][]) {
  const cell = (text: string) => {
    const safe = /^[\s]*[=+\-@\t\r]/.test(text) && asNumber(text) === null ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  // The mark at the start tells Excel that the text is Unicode.
  return new Blob([`\ufeff${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" });
}

// ---------------------------------------------------------------- reading

const MAX_ENTRIES = 5000;
const MAX_PART = 80 * 1024 * 1024;
const MAX_TOTAL = 200 * 1024 * 1024;
export class OfficeError extends Error {
  constructor(readonly problem: "not-office" | "too-large" | "locked" | "old-format" | "empty") { super(problem); }
}

/** Checks the unpacked size before unpacking, because a tiny ZIP can hold a huge file. */
export async function openOffice(file: Blob): Promise<JSZip> {
  const start = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  // The older format, also used for files with a password.
  if (start[0] === 0xd0 && start[1] === 0xcf) throw new OfficeError("old-format");
  if (start[0] !== 0x50 || start[1] !== 0x4b) throw new OfficeError("not-office");
  const { default: Zip } = await import("jszip");
  const zip = await Zip.loadAsync(await file.arrayBuffer()).catch(() => { throw new OfficeError("not-office"); });
  const entries = Object.values(zip.files);
  const sizes = entries.map((entry) => (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0);
  if (entries.length > MAX_ENTRIES || sizes.some((size) => size > MAX_PART) || sizes.reduce((sum, size) => sum + size, 0) > MAX_TOTAL) throw new OfficeError("too-large");
  return zip;
}

/** The browser's reader loads nothing from outside. Files that define their own entities are refused. */
export async function readXml(zip: JSZip, path: string): Promise<Document | null> {
  const text = await zip.file(path)?.async("string");
  if (text === undefined) return null;
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new OfficeError("not-office");
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.getElementsByTagName("parsererror").length) throw new OfficeError("not-office");
  return document;
}

export const all = (node: Document | Element, name: string) => Array.from(node.getElementsByTagNameNS("*", name));
export const child = (node: Element | null | undefined, name: string) => Array.from(node?.children ?? []).find((item) => item.localName === name) ?? null;
/** An attribute whatever its prefix. */
export const attribute = (node: Element | null | undefined, name: string) => Array.from(node?.attributes ?? []).find((item) => item.localName === name)?.value ?? null;

/** Where each relation id points, for files inside the ZIP only. */
export async function readRelations(zip: JSZip, path: string) {
  const folder = path.slice(0, path.lastIndexOf("/") + 1);
  const document = await readXml(zip, `${folder}_rels/${path.slice(folder.length)}.rels`);
  const targets = new Map<string, string>();
  for (const item of document ? all(document, "Relationship") : []) {
    if (item.getAttribute("TargetMode") === "External") continue;
    const target = item.getAttribute("Target") ?? "";
    const parts: string[] = [];
    for (const part of (target.startsWith("/") ? target.slice(1) : folder + target).split("/")) {
      if (part === "..") parts.pop();
      else if (part && part !== ".") parts.push(part);
    }
    targets.set(item.getAttribute("Id") ?? "", parts.join("/"));
  }
  return targets;
}
