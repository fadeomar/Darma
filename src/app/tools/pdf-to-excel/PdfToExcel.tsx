"use client";

import { useState } from "react";
import { readPieces } from "@/features/pdf/textLines";
import { PdfError } from "@/features/pdf/pdfFile";
import { PageRange, readPages } from "@/features/pdf/ui/PageRange";
import { PdfToolForm } from "@/features/pdf/ui/PdfToolForm";
import { count, secondaryText } from "@/features/pdf/ui/parts";
import { findTables, type Table } from "./findTables";
import { TableEditor } from "./TableEditor";

export default function PdfToExcel() {
  const [range, setRange] = useState("");
  return (
    <PdfToolForm
      action="Find tables"
      run={async ({ document, base, pageCount, signal, onProgress }) => {
        const pages = readPages(range, pageCount, "excel-pages");
        const tables: Table[] = [];
        let words = 0;
        for (const [index, number] of pages.entries()) {
          const page = await readPieces(document, number, signal);
          words += page.pieces.length;
          tables.push(...findTables(page, number));
          onProgress(index + 1, pages.length);
        }
        if (!words) throw new PdfError("no-text");
        if (!tables.length) return { files: [], title: "We found no tables", summary: "This tool looks for text in rows and columns. Try PDF to Text if you need the words." };
        return {
          files: [], title: `We found ${count(tables.length, "table")}`, summary: "Compare the cells with your PDF and correct them before you save.",
          extra: <TableEditor tables={tables} base={base} />,
        };
      }}
    >
      {({ settingError }) => (
        <div className="max-w-lg space-y-3">
          <PageRange id="excel-pages" value={range} error={settingError} onChange={setRange} />
          <p className={secondaryText}>Simple tables work best. Joined cells, and rows with text on several lines, usually need correcting.</p>
        </div>
      )}
    </PdfToolForm>
  );
}
