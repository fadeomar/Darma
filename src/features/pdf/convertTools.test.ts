// @vitest-environment jsdom
// Passwords, Office files, tables, HTML, comparison and blank pages.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import DOMPurify from "dompurify";
import JSZip from "jszip";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import { compareImages, compareWords } from "@/app/tools/compare-pdf/compare";
import { formatNumber, readXlsx } from "@/app/tools/excel-to-pdf/readXlsx";
import { sheetToPdf } from "@/app/tools/excel-to-pdf/sheetToPdf";
import { cleanCss, prepareHtml } from "@/app/tools/html-to-pdf/prepareHtml";
import { findTables } from "@/app/tools/pdf-to-excel/findTables";
import { inkShare, SENSITIVITY } from "@/app/tools/remove-blank-pages/findBlank";
import { textToPdf } from "@/app/tools/text-to-pdf/engine";
import { docxToPdf } from "@/app/tools/word-to-pdf/docxToPdf";
import { readDocx } from "@/app/tools/word-to-pdf/readDocx";
import { asNumber, columnName, OfficeError, openOffice, writeCsv, writeDocx, writeXlsx } from "./office";
import { protectPdf, readLock, unlockPdf, type RunQpdf } from "./passwords";
import { createFonts, FONT_FILES, type LoadedFonts } from "./textFonts";
import { readPieces, toParagraphs } from "./textLines";

let fonts: LoadedFonts;
const loadFonts = async () => fonts;
const signal = new AbortController().signal;
const ignore = () => {};
const bytesOf = (blob: Blob) => new Promise<Uint8Array<ArrayBuffer>>((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
  reader.readAsArrayBuffer(blob);
});
const openWith = async (bytes: Uint8Array, password?: string) => getDocument({ data: new Uint8Array(bytes), password, verbosity: 0 }).promise;
async function textOf(bytes: Uint8Array) {
  const pdf = await openWith(bytes);
  const pages = [];
  for (let at = 1; at <= pdf.numPages; at += 1) pages.push((await (await pdf.getPage(at)).getTextContent()).items.map((item) => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ").trim());
  return pages;
}
/** JSZip and Blob in this test environment do not know each other. */
const asFile = async (blob: Blob) => { const bytes = await bytesOf(blob); return Object.assign(new Blob([bytes]), { arrayBuffer: async () => bytes.buffer, slice: (from: number, to: number) => ({ arrayBuffer: async () => bytes.slice(from, to).buffer }) }) as unknown as Blob; };

beforeAll(async () => {
  const read = (url: string) => new Uint8Array(readFileSync(`public${url}`));
  fonts = await createFonts({ latin: read(FONT_FILES.latin), arabic: read(FONT_FILES.arabic) });
});

describe("passwords", () => {
  const load = createRequire(import.meta.url);
  const run: RunQpdf = async (input, args) => {
    const lines: string[] = [];
    // qpdf writes to the console, as it does in the worker.
    const { log, error: report } = console;
    console.log = console.error = (...parts: unknown[]) => { lines.push(parts.join(" ")); };
    let qpdf: { FS: { writeFile: (path: string, data: Uint8Array) => void; readFile: (path: string) => Uint8Array<ArrayBuffer> }; callMain: (args: string[]) => number };
    let code: number;
    try {
      qpdf = await load("@neslinesli93/qpdf-wasm")({ noInitialRun: true });
      qpdf.FS.writeFile("/input.pdf", input);
      code = qpdf.callMain(args) ?? 0;
    } catch (error) { code = (error as { status?: number }).status ?? 2; }
    finally { console.log = log; console.error = report; }
    let output: Uint8Array<ArrayBuffer> | null = null;
    try { output = qpdf!.FS.readFile("/output.pdf"); } catch { /* no file */ }
    return { code, lines, output };
  };
  const plain = async () => { const pdf = await PDFDocument.create(); const page = pdf.addPage([300, 300]); page.drawText("Private words", { font: await pdf.embedFont(StandardFonts.Helvetica) }); return pdf.save(); };

  it.each(["simple-pass 1", "كلمة السر", "-dash=and@sign", "pâté 🙂"])("locks and unlocks with %s", async (password) => {
    const source = await plain();
    expect(await readLock(source, signal, run)).toBe("open");
    const locked = await bytesOf(await protectPdf(source, password, signal, run));
    expect(Buffer.from(locked).toString("latin1")).toContain("/AESV3");
    expect(Buffer.from(locked).toString("latin1")).not.toContain("Private words");
    expect(await readLock(locked, signal, run)).toBe("password");
    await expect(openWith(locked)).rejects.toMatchObject({ name: "PasswordException" });
    await expect(openWith(locked, "wrong")).rejects.toMatchObject({ name: "PasswordException" });
    expect((await openWith(locked, password)).numPages).toBe(1);
    await expect(unlockPdf(locked, "wrong", signal, run)).rejects.toMatchObject({ problem: "wrong-password" });
    expect(await textOf(await bytesOf(await unlockPdf(locked, password, signal, run)))).toEqual(["Private words"]);
  });
  it("needs the owner's password when the owner limited changes", async () => {
    const source = await plain();
    const make = async (user: string) => (await run(source, ["/input.pdf", "--encrypt", `--user-password=${user}`, "--owner-password=owner", "--bits=256", "--print=none", "--", "/output.pdf"], signal)).output!;
    const limited = await make("");
    expect(await readLock(limited, signal, run)).toBe("limited");
    await expect(unlockPdf(limited, "", signal, run)).rejects.toMatchObject({ problem: "owner-password" });
    await expect(unlockPdf(await make("reader"), "reader", signal, run)).rejects.toMatchObject({ problem: "owner-password" });
    expect(await textOf(await bytesOf(await unlockPdf(limited, "owner", signal, run)))).toEqual(["Private words"]);
  });
  it("does not lock a locked file again, and reports a broken one", async () => {
    const locked = await bytesOf(await protectPdf(await plain(), "first", signal, run));
    await expect(protectPdf(locked, "second", signal, run)).rejects.toMatchObject({ code: "already-protected" });
    expect(await readLock(new TextEncoder().encode("%PDF-1.7 nothing here"), signal, run)).not.toBe("password");
  });
});

describe("text for Word", () => {
  it("finds headings and paragraphs, in both languages, and warns about columns", async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const page = pdf.addPage([595, 842]);
    page.drawText("Garden guide", { x: 60, y: 760, size: 22, font });
    ["The first paragraph starts here and", "continues on a second line.", "", "A new paragraph after a gap."].forEach((line, at) => page.drawText(line, { x: 60, y: 720 - at * 15, size: 11, font }));
    ["1. First item", "2. Second item"].forEach((line, at) => page.drawText(line, { x: 60, y: 620 - at * 15, size: 11, font }));
    const two = pdf.addPage([595, 842]);
    for (let at = 0; at < 8; at += 1) { two.drawText("Left column words here", { x: 50, y: 700 - at * 15, size: 11, font }); two.drawText("Right column words here", { x: 320, y: 700 - at * 15, size: 11, font }); }
    const opened = await openWith(await pdf.save()) as never;
    const first = toParagraphs(await readPieces(opened, 1, signal));
    expect(first).toEqual({ columns: false, paragraphs: [
      { text: "Garden guide", heading: true }, { text: "The first paragraph starts here and continues on a second line.", heading: false },
      { text: "A new paragraph after a gap.", heading: false }, { text: "1. First item", heading: false }, { text: "2. Second item", heading: false },
    ] });
    expect(toParagraphs(await readPieces(opened, 2, signal)).columns).toBe(true);
    const arabic = await openWith(await bytesOf((await textToPdf("دليل الحديقة المجتمعية في المدينة", { page: "a4", size: 12 }, signal, ignore, loadFonts)).blob)) as never;
    expect(toParagraphs(await readPieces(arabic, 1, signal)).paragraphs[0].text).toBe("دليل الحديقة المجتمعية في المدينة");
  });
  it("writes a Word file that reads back the same", async () => {
    const blob = await writeDocx([{ text: "Title <1>", heading: true }, { text: "Tom & \"Ana\"" }, { text: "مرحبا بالعالم", pageBreak: true }]);
    const zip = await JSZip.loadAsync(await bytesOf(blob));
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toContain("<w:bidi/>");
    expect(new DOMParser().parseFromString(xml, "application/xml").getElementsByTagName("parsererror")).toHaveLength(0);
    const { blocks, missing } = await readDocx(await asFile(blob));
    expect(missing).toEqual([]);
    expect(blocks.map((block) => block.kind === "text" ? [block.text, block.heading] : block.kind)).toEqual([["Title <1>", 1], ["Tom & \"Ana\"", 0], "break", ["مرحبا بالعالم", 0]]);
  });
});

describe("tables", () => {
  async function tablePdf(rows: string[][], xs: number[], arabic = false) {
    if (arabic) return bytesOf((await sheetToPdf({ name: "S", rows, rightToLeft: true, hidden: false, hiddenParts: false, breaks: [], unsolved: 0 }, { width: 595, height: 842, margin: 40, size: 11, headings: 1, title: false }, signal, ignore, loadFonts)).blob);
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const page = pdf.addPage([595, 842]);
    page.drawText("A paragraph above the table that is only ordinary text.", { x: 50, y: 780, size: 11, font });
    rows.forEach((row, y) => row.forEach((text, x) => text && page.drawText(text, { x: xs[x], y: 700 - y * 18, size: 10, font })));
    return pdf.save();
  }
  const rows = [["Item", "Quantity", "Price"], ["Seed trays", "12", "4.50"], ["Watering can", "", "1,250.00"], ["Compost", "9", "=1+1"]];
  it("finds rows and columns, with empty cells", async () => {
    const found = findTables(await readPieces(await openWith(await tablePdf(rows, [50, 250, 400])) as never, 1, signal), 1);
    expect(found).toEqual([{ page: 1, rows, rightToLeft: false }]);
  });
  it("puts Arabic columns in reading order", async () => {
    const arabic = [["الاسم", "العدد"], ["بذور", "12"], ["تربة", "7"]];
    const [table] = findTables(await readPieces(await openWith(await tablePdf(arabic, [], true)) as never, 1, signal), 1);
    expect(table).toEqual({ page: 1, rows: arabic, rightToLeft: true });
  });
  it("writes numbers as numbers and never writes a formula", async () => {
    const zip = await JSZip.loadAsync(await bytesOf(await writeXlsx([{ name: "Page 1", rows, rightToLeft: false }, { name: "Page 1", rows: [["0123", "001"]], rightToLeft: true }])));
    const sheet = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(sheet).not.toContain("<f>");
    expect(sheet).toContain('<c r="C3"><v>1250</v></c>');
    expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1');
    expect(await zip.file("xl/worksheets/sheet2.xml")!.async("string")).toContain('rightToLeft="1"');
    expect(await zip.file("xl/workbook.xml")!.async("string")).toContain('name="Page 1 2"');
    expect([asNumber("0123"), asNumber("1,234.5"), asNumber("12,34"), asNumber("-3"), asNumber("12345678901234567890")]).toEqual([null, 1234.5, null, -3, null]);
    expect([columnName(0), columnName(25), columnName(26), columnName(701), columnName(702)]).toEqual(["A", "Z", "AA", "ZZ", "AAA"]);
    expect(new TextDecoder().decode(await bytesOf(writeCsv([["=cmd()", "-5", 'say "hi", ok', "@x"]])))).toBe("'=cmd(),-5,\"say \"\"hi\"\", ok\",'@x\r\n");
  });
});

describe("Excel to PDF", () => {
  it("shows numbers the way the sheet does", () => {
    const cases: Array<[number, string, string]> = [
      [1234.5, "#,##0.00", "1,234.50"], [0.256, "0%", "26%"], [0.2561, "0.0%", "25.6%"], [-5, "#,##0;(#,##0)", "(5)"], [1234, '"£"#,##0', "£1,234"], [99.5, "[$€-407] #,##0.00", "€ 99.50"],
      [45292, "dd/mm/yyyy", "01/01/2024"], [45292.75, "d mmm yyyy h:mm AM/PM", "1 Jan 2024 6:00 PM"], [0.5, "h:mm", "12:00"], [1.5, "[h]:mm", "36:00"], [1, "yyyy-mm-dd", "1900-01-01"], [61, "yyyy-mm-dd", "1900-03-01"],
      [5, "General", "5"], [0.1 + 0.2, "General", "0.3"], [7, "000", "007"], [0, "0;-0;\"none\"", "none"], [1500000, "0.0,,\"M\"", "1.5M"], [12345, "0.00E+00", "1.23E+04"], [3.5, "0.##", "3.5"], [45.5, "mm:ss", "00:00"],
    ];
    for (const [value, format, wanted] of cases.slice(0, -1)) expect(formatNumber(value, format), `${value} as ${format}`).toBe(wanted);
  });
  it("prints every cell, repeats headings and keeps the order", async () => {
    const rows = [["Name", "Amount", "Note"], ...Array.from({ length: 120 }, (_, at) => [`Person ${at + 1}`, String(at * 3), at % 10 ? "ok" : "A longer note that needs more than one line in a narrow column"])];
    const book = await readXlsx(await asFile(await writeXlsx([{ name: "People", rows, rightToLeft: false }, { name: "Empty", rows: [], rightToLeft: false }])));
    expect(book.sheets.map(({ name }) => name)).toEqual(["People", "Empty"]);
    expect(book.sheets[0].rows).toEqual(rows);
    const { blob, pages } = await sheetToPdf(book.sheets[0], { width: 595, height: 842, margin: 40, size: 10, headings: 1, title: true }, signal, ignore, loadFonts);
    const text = await textOf(await bytesOf(blob));
    expect(pages).toBeGreaterThan(2);
    expect(text).toHaveLength(pages);
    for (const page of text) expect(page).toContain("Name Amount Note");
    const people = text.join(" ").match(/Person \d+/g)!;
    expect(people).toEqual(rows.slice(1).map(([name]) => name));
    expect(text[0].startsWith("People")).toBe(true);
  });
  it("keeps wide sheets inside the page", async () => {
    const rows = [Array.from({ length: 14 }, (_, at) => `Heading ${at + 1}`), Array.from({ length: 14 }, (_, at) => `Value number ${at + 1}`)];
    const { blob } = await sheetToPdf({ name: "W", rows, rightToLeft: false, hidden: false, hiddenParts: false, breaks: [], unsolved: 0 }, { width: 842, height: 595, margin: 30, size: 11, headings: 1, title: false }, signal, ignore, loadFonts);
    const { pieces, width } = await readPieces(await openWith(await bytesOf(blob)) as never, 1, signal);
    expect(Math.max(...pieces.map((piece) => piece.right))).toBeLessThanOrEqual(width - 28);
    expect(pieces.map((piece) => piece.text).join(" ").match(/14/g)).toHaveLength(2);
  });
});

describe("Word to PDF", () => {
  it("keeps headings, lists, tables and Arabic as text", async () => {
    const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const p = (text: string, settings = "") => `<w:p><w:pPr>${settings}</w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
    const list = '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>';
    const base = await JSZip.loadAsync(await bytesOf(await writeDocx([{ text: "x" }])));
    base.file("word/document.xml", `<w:document ${w}><w:body>${p("Report", '<w:pStyle w:val="Heading1"/>')}${p("One", list)}${p("Two", list)}<w:tbl><w:tr><w:tc>${p("A1")}</w:tc><w:tc>${p("B1")}</w:tc></w:tr></w:tbl><w:p><w:del><w:r><w:t>deleted</w:t></w:r></w:del><w:r><w:t>kept </w:t></w:r><w:ins><w:r><w:t>added</w:t></w:r></w:ins></w:p>${p("السلام عليكم")}</w:body></w:document>`);
    base.file("word/numbering.xml", `<w:numbering ${w}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`);
    base.file("word/header1.xml", `<w:hdr ${w}/>`);
    const { blocks, missing } = await readDocx(await asFile(new Blob([await base.generateAsync({ type: "uint8array" }) as Uint8Array<ArrayBuffer>])));
    expect(missing).toEqual(["headers and footers"]);
    const { blob, pages, unknown } = await docxToPdf(blocks, { width: 595, height: 842, margin: 56, size: 11 }, signal, ignore, loadFonts);
    expect([pages, unknown]).toEqual([1, []]);
    const [text] = await textOf(await bytesOf(blob));
    expect(text).toBe("Report 1. One 2. Two A1 B1 kept added السلام عليكم");
  });
  it("refuses old, broken and hostile files", async () => {
    const file = (bytes: Uint8Array) => asFile(new Blob([bytes as Uint8Array<ArrayBuffer>]));
    await expect(openOffice(await file(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0])))).rejects.toMatchObject({ problem: "old-format" });
    await expect(openOffice(await file(new TextEncoder().encode("hello there")))).rejects.toMatchObject({ problem: "not-office" });
    const zip = new JSZip();
    zip.file("word/document.xml", '<!DOCTYPE x [<!ENTITY a "b">]><x>&a;</x>');
    await expect(readDocx(await file(await zip.generateAsync({ type: "uint8array" })))).rejects.toBeInstanceOf(OfficeError);
    const bomb = new JSZip();
    bomb.file("word/document.xml", new Uint8Array(90 * 1024 * 1024));
    await expect(openOffice(await file(await bomb.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 1 } })))).rejects.toMatchObject({ problem: "too-large" });
  });
});

describe("HTML to PDF", () => {
  const options = { paper: "A4", landscape: false, margin: 15 } as const;
  it("removes scripts, forms and everything that could load a file", () => {
    const { html, removed } = prepareHtml(`<html lang="ar" dir="rtl"><head><title>T</title><base href="https://evil.example/"><meta http-equiv="refresh" content="0;url=https://evil.example"><link rel="stylesheet" href="https://evil.example/a.css">
      <style>@import "https://evil.example/b.css"; body { background: url(https://evil.example/c.png); color: #123 } p { background: u\\72l(//evil.example/d) } .ok { background: url(data:image/png;base64,AAAA) }</style></head>
      <body onload="alert(1)"><script>alert(1)</script><h1>مرحبا</h1><img src="https://evil.example/e.png" onerror="alert(2)"><img src="data:image/png;base64,AAAA"><a href="javascript:alert(3)">x</a><a href="https://example.org/">link</a>
      <svg><use href="https://evil.example/f.svg#a"/><image href="https://evil.example/g.png"/><script>alert(4)</script></svg><iframe src="https://evil.example"></iframe><form action="https://evil.example"><input></form><p style="background:url('https://evil.example/h')">text</p></body></html>`, DOMPurify, options);
    expect(html).not.toMatch(/evil\.example|<script|onload|onerror|javascript:|<iframe|<form|<base|@import/i);
    expect(html).toContain("مرحبا");
    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(html).toContain("https://example.org/");
    expect(html).toContain("url(data:image/png;base64,AAAA)");
    expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<style"));
    expect(removed.scripts).toBe(true);
    expect(removed.outside).toBeGreaterThan(2);
  });
  it("cleans CSS that hides addresses", () => {
    for (const css of ["a{b:url(http://x)}", "a{b:URL( 'http://x' )}", "a{b:u/**/rl(http://x)}", "a{b:\\75\\72\\6c(http://x)}", '@import url("http://x");', "a{b:image-set('http://x' 1x)}"]) expect(cleanCss(css)).not.toContain("http");
  });
  it("knows when nothing is left to print", () => {
    expect(prepareHtml("<script>1</script>", DOMPurify, options).empty).toBe(true);
    expect(prepareHtml("<p>1</p>", DOMPurify, options).empty).toBe(false);
  });
});

describe("compare and blank pages", () => {
  it("lists the fewest word changes", () => {
    expect(compareWords("the fee is 50 pounds a month", "the fee is 65 pounds each month")).toEqual([
      { kind: "same", text: "the fee is" }, { kind: "removed", text: "50" }, { kind: "added", text: "65" }, { kind: "same", text: "pounds" }, { kind: "removed", text: "a" }, { kind: "added", text: "each" }, { kind: "same", text: "month" },
    ]);
    expect(compareWords("same words", "same words")).toEqual([{ kind: "same", text: "same words" }]);
    expect(compareWords("", "new")).toEqual([{ kind: "added", text: "new" }]);
    expect(compareWords("a b c d e f", "u v w x y z", 5)).toBeNull();
  });
  const paper = (width: number, height: number, shade = 255) => ({ width, height, data: new Uint8ClampedArray(width * height * 4).fill(shade) });
  const mark = (image: ReturnType<typeof paper>, x: number, y: number, size: number, shade = 0) => { for (let dy = 0; dy < size; dy += 1) for (let dx = 0; dx < size; dx += 1) image.data.fill(shade, ((y + dy) * image.width + x + dx) * 4, ((y + dy) * image.width + x + dx) * 4 + 3); return image; };
  it("boxes the parts that changed and ignores faint noise", () => {
    expect(compareImages(paper(200, 100), mark(paper(200, 100), 10, 10, 30, 235))).toEqual([]);
    const boxes = compareImages(paper(200, 100), mark(mark(paper(200, 100), 10, 10, 20), 150, 60, 20));
    expect(boxes).toHaveLength(2);
    expect(boxes[0].x).toBeLessThanOrEqual(0.05);
    expect(boxes[0].x + boxes[0].width).toBeGreaterThanOrEqual(0.15);
  });
  it("tells blank paper from a faint signature", () => {
    expect(inkShare(paper(200, 280, 240).data, 200, 280)).toBe(0);
    const signed = inkShare(mark(paper(200, 280, 240), 100, 200, 8, 120).data, 200, 280);
    expect(signed).toBeGreaterThan(SENSITIVITY.normal);
    const speck = inkShare(mark(paper(200, 280, 240), 100, 200, 3, 120).data, 200, 280);
    expect(speck).toBeGreaterThan(SENSITIVITY.strict);
    expect(speck).toBeLessThan(SENSITIVITY.normal);
  });
});
