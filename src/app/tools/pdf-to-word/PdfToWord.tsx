"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui";
import { writeDocx, type WordParagraph } from "@/features/pdf/office";
import { PdfError } from "@/features/pdf/pdfFile";
import { readPieces, toParagraphs } from "@/features/pdf/textLines";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { EditedText, type TextPart } from "@/features/pdf/ui/EditedText";
import { PageRange, readPages } from "@/features/pdf/ui/PageRange";
import { PdfToolForm } from "@/features/pdf/ui/PdfToolForm";
import { Check, count, Notice, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";

/** Blank lines separate paragraphs. A line that starts with # is a heading. */
export function toWordParagraphs(parts: TextPart[], newPages: boolean): WordParagraph[] {
  return parts.flatMap((part, page) => part.text.split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean).map((text, at) => {
    const heading = /^#\s+/.test(text);
    return { text: heading ? text.replace(/^#\s+/, "") : text, heading, pageBreak: newPages && page > 0 && at === 0 };
  }));
}

export default function PdfToWord() {
  const [range, setRange] = useState("");
  const [newPages, setNewPages] = useState(true);
  return (
    <PdfToolForm
      action="Get the text"
      run={async ({ document, base, pageCount, signal, onProgress }) => {
        const pages = readPages(range, pageCount, "word-pages");
        const parts: TextPart[] = [];
        const [columns, empty] = [[] as number[], [] as number[]];
        for (const [index, number] of pages.entries()) {
          const found = toParagraphs(await readPieces(document, number, signal));
          if (found.columns) columns.push(number);
          if (!found.paragraphs.length) empty.push(number);
          parts.push({
            id: String(number), title: `Page ${number}`, text: found.paragraphs.map(({ text, heading }) => heading ? `# ${text}` : text).join("\n\n"),
            note: found.columns ? "This page has columns or a table. Check the order of the text." : found.paragraphs.length ? undefined : "We found no text on this page. It may be blank or a scan.",
          });
          onProgress(index + 1, pages.length);
        }
        if (empty.length === pages.length) throw new PdfError("no-text");
        return {
          files: [], title: "Check the text, then save it", summary: "You can correct it here first. Lines that start with # become headings.",
          extra: (
            <div className="space-y-4">
              {columns.length ? <Notice>{count(columns.length, "page")} {columns.length === 1 ? "has" : "have"} columns or tables, so the text may be in the wrong order.</Notice> : null}
              {empty.length ? <p className={secondaryText}>{count(empty.length, "page")} had no text. If {empty.length === 1 ? "it is a scan" : "they are scans"}, use <Link className="font-semibold underline underline-offset-4" href="/tools/pdf-ocr">Read scanned PDFs</Link> first.</p> : null}
              <EditedText fileName={`${base}.txt`} marked={false} parts={parts}>
                {(edited) => <Button leftIcon={<FileText aria-hidden className="size-4" />} onClick={() => void writeDocx(toWordParagraphs(edited, newPages)).then((blob) => downloadBlobFile({ blob, filename: `${base}.docx` }))}>Download Word file</Button>}
              </EditedText>
            </div>
          ),
        };
      }}
    >
      {({ settingError }) => (
        <div className="space-y-4">
          <div className={settingsGrid}>
            <PageRange id="word-pages" value={range} error={settingError} onChange={setRange} />
            <Check checked={newPages} onChange={setNewPages}>Start each PDF page on a new page in Word</Check>
          </div>
          <p className={secondaryText}>This moves the words, paragraphs and headings. It does not copy the design, pictures or tables.</p>
        </div>
      )}
    </PdfToolForm>
  );
}
