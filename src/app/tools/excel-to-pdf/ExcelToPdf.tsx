"use client";

import { useState } from "react";
import { InlineError, Select } from "@/components/ui";
import { OfficeError, XLSX_TYPE } from "@/features/pdf/office";
import { MM, PAPER, type PaperId } from "@/features/pdf/paper";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { DocToolForm } from "@/features/pdf/ui/DocToolForm";
import { checkOfficeSize, officeMessage } from "@/features/pdf/ui/officeErrors";
import { Check, count, Labelled, Notice, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { readXlsx, type WorkBook } from "./readXlsx";
import { sheetToPdf } from "./sheetToPdf";

export default function ExcelToPdf() {
  const [chosen, setChosen] = useState(0);
  const [paper, setPaper] = useState<PaperId>("a4");
  const [landscape, setLandscape] = useState(true);
  const [margin, setMargin] = useState(12);
  const [size, setSize] = useState(10);
  const [headings, setHeadings] = useState(1);
  const [title, setTitle] = useState(false);
  return (
    <DocToolForm<WorkBook>
      kind="Excel file" accept={`.xlsx,${XLSX_TYPE}`} dropType="application/" limits="One .xlsx file, up to 25 MB and 60,000 filled cells." action="Make PDF"
      open={async (file) => {
        checkOfficeSize(file);
        const [book] = await Promise.all([readXlsx(file), import("pdf-lib").catch(() => null), loadTextFonts().catch(() => null)]);
        const first = book.sheets.findIndex((sheet) => !sheet.hidden && sheet.rows.length);
        if (first < 0) throw new OfficeError("empty");
        setChosen(first);
        setLandscape((book.sheets[first].rows[0]?.length ?? 0) > 5);
        return book;
      }}
      run={async ({ details, base, signal, onProgress }) => {
        const sheet = details.sheets[chosen];
        const [short, long] = PAPER[paper].size;
        const [width, height] = landscape ? [long, short] : [short, long];
        const result = await sheetToPdf(sheet, { width, height, margin: margin * MM, size, headings, title }, signal, onProgress);
        return {
          files: [{ name: `${base}.pdf`, blob: result.blob }], title: "Your PDF is ready",
          summary: `It has ${count(result.pages, "page")}.${result.size < size ? ` The text was made smaller (${result.size} pt) so every column fits.` : ""}${result.unknown.length ? ` We could not write ${result.unknown.slice(0, 6).join(" ")}` : ""}`,
        };
      }}
      explain={officeMessage("Excel", ".xlsx")}
    >
      {({ details, settingError }) => {
        const sheet = details.sheets[chosen];
        return (
          <div className="space-y-4">
            <div className={settingsGrid}>
              <Labelled id="excel-sheet" label="Sheet"><Select id="excel-sheet" value={chosen} onChange={(event) => setChosen(Number(event.target.value))}>{details.sheets.map(({ name, rows, hidden }, at) => <option key={at} value={at} disabled={!rows.length}>{name}{hidden ? " (hidden)" : ""}{rows.length ? "" : " (empty)"}</option>)}</Select></Labelled>
              <Labelled id="excel-paper" label="Page size"><Select id="excel-paper" value={paper} onChange={(event) => setPaper(event.target.value as PaperId)}>{Object.entries(PAPER).map(([id, { name }]) => <option key={id} value={id}>{name}</option>)}</Select></Labelled>
              <Labelled id="excel-turn" label="Direction"><Select id="excel-turn" value={landscape ? "wide" : "tall"} onChange={(event) => setLandscape(event.target.value === "wide")}><option value="wide">Sideways (landscape)</option><option value="tall">Upright (portrait)</option></Select></Labelled>
              <Labelled id="excel-margin" label="Margin"><Select id="excel-margin" value={margin} onChange={(event) => setMargin(Number(event.target.value))}><option value={7}>Narrow</option><option value={12}>Normal</option><option value={20}>Wide</option></Select></Labelled>
              <Labelled id="excel-size" label="Largest text size"><Select id="excel-size" value={size} onChange={(event) => setSize(Number(event.target.value))}><option value={8}>8 pt</option><option value={10}>10 pt</option><option value={12}>12 pt</option></Select></Labelled>
              <Labelled id="excel-headings" label="Repeat at the top of each page"><Select id="excel-headings" value={headings} onChange={(event) => setHeadings(Number(event.target.value))}><option value={0}>Nothing</option><option value={1}>First row</option><option value={2}>First 2 rows</option><option value={3}>First 3 rows</option></Select></Labelled>
            </div>
            <Check checked={title} onChange={setTitle}>Put the sheet name at the top</Check>
            {details.charts ? <Notice>This file has charts or pictures. They will not be in the PDF.</Notice> : null}
            {sheet.unsolved ? <Notice>{count(sheet.unsolved, "formula")} had no saved result and will be empty. Open the file in Excel, save it and try again.</Notice> : null}
            {sheet.hiddenParts ? <p className={secondaryText}>Rows and columns that are hidden in the sheet are left out.</p> : null}
            <InlineError>{settingError?.message}</InlineError>
            <div role="region" aria-label="Start of the sheet" tabIndex={0} className="max-h-72 overflow-auto rounded-lg border border-[var(--color-border-default)] focus-visible:shadow-[var(--focus-ring)]">
              <table dir={sheet.rightToLeft ? "rtl" : "ltr"} className="border-collapse text-sm text-[var(--color-text-primary)]">
                <caption className="sr-only">First rows of {sheet.name}</caption>
                <tbody>{sheet.rows.slice(0, 15).map((row, y) => <tr key={y}>{row.slice(0, 30).map((text, x) => <td key={x} dir="auto" className="max-w-60 truncate border border-[var(--color-border-default)] px-2 py-1">{text}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p className={secondaryText}>{count(sheet.rows.length, "row")} and {count(sheet.rows[0]?.length ?? 0, "column")}. Colours, charts and joined cells are not kept.</p>
          </div>
        );
      }}
    </DocToolForm>
  );
}
