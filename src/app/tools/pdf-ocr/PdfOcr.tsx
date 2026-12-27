"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui";
import type { OcrLanguage } from "@/features/pdf/ocr";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { EditedText } from "@/features/pdf/ui/EditedText";
import { OcrLanguageField } from "@/features/pdf/ui/OcrLanguageField";
import { PageRange, readPages } from "@/features/pdf/ui/PageRange";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Check, Choices, count, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { MAX_OCR_PAGES, recognisePdf } from "./recognisePdf";

const NOTES = { read: undefined, "had-text": "This page already had text, so we did not read it again.", empty: "We found no text on this page.", failed: "This page could not be read. The other pages are not affected." } as const;

export default function PdfOcr() {
  const [language, setLanguage] = useState<OcrLanguage>("eng");
  const [range, setRange] = useState("");
  const [output, setOutput] = useState<"pdf" | "text">("pdf");
  const [again, setAgain] = useState(false);
  return (
    <PdfToolForm
      action="Read the text"
      prepare={loadTextFonts}
      run={async ({ document, file, base, pageCount, signal, onProgress }) => {
        const pages = readPages(range, pageCount, "ocr-pages");
        if (pages.length > MAX_OCR_PAGES) throw new SettingError(`Choose up to ${MAX_OCR_PAGES} pages at a time, such as 1-${MAX_OCR_PAGES}.`, "ocr-pages");
        const { results, blob } = await recognisePdf(document, output === "pdf" ? await file.arrayBuffer() : null, pages, language, again, signal, onProgress);
        const total = (state: string) => results.filter((page) => page.state === state).length;
        const read = total("read");
        const summary = [
          read ? `We read ${count(read, "page")}. Check names and numbers: some letters may be wrong.` : "We read no new pages.",
          total("had-text") ? `${count(total("had-text"), "page")} already had text.` : "", total("empty") ? `${count(total("empty"), "page")} had no text we could find.` : "", total("failed") ? `${count(total("failed"), "page")} could not be read.` : "",
        ].filter(Boolean).join(" ");
        return {
          files: [], title: read ? "Your text is ready" : total("had-text") ? "This PDF already has text" : "We found no text", summary,
          extra: (
            <div className="space-y-4">
              {blob ? (
                <div className="space-y-1">
                  <Button size="lg" leftIcon={<Download aria-hidden className="size-5" />} onClick={() => downloadBlobFile({ blob, filename: `${base}-searchable.pdf` })}>Download searchable PDF</Button>
                  <p className={secondaryText}>It looks the same, and you can search and copy the text. Corrections you make below are not added to it.</p>
                </div>
              ) : null}
              <EditedText fileName={`${base}.txt`} marked={results.length > 1} parts={results.map((page) => ({ id: String(page.page), title: `Page ${page.page}`, text: page.text, note: page.state === "read" && (page.confidence ?? 100) < 60 ? "This page was hard to read. Check it carefully." : NOTES[page.state] }))} />
            </div>
          ),
        };
      }}
    >
      {({ settingError }) => (
        <div className="space-y-4">
          <div className={settingsGrid}>
            <div className="space-y-5">
              <OcrLanguageField value={language} onChange={setLanguage} />
              <PageRange id="ocr-pages" value={range} error={settingError} onChange={setRange} />
            </div>
            <Choices legend="What do you need?" name="ocr-output" value={output} onChange={(value) => setOutput(value)} options={[{ value: "pdf", title: "A searchable PDF, and the text", help: "The same pages, with text you can search and copy." }, { value: "text", title: "Only the text", help: "A little faster." }]} />
          </div>
          <Check checked={again} onChange={setAgain}>Also read pages that already have text</Check>
          <p className={secondaryText}>Reading takes a few seconds for each page. Clear, printed text works best. Handwriting usually does not work.</p>
        </div>
      )}
    </PdfToolForm>
  );
}
