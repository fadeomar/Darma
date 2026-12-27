"use client";

import { useState } from "react";
import { CopyButton, InlineError, Input, Textarea } from "@/components/ui";
import { parsePageRange } from "@/features/pdf/pageRange";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { count, Labelled, labelText, settingsGrid } from "@/features/pdf/ui/parts";
import { extractText } from "./extractText";

/** A very long preview would make the page slow. The download has everything. */
const PREVIEW = 50_000;

export default function PdfToText() {
  const [range, setRange] = useState("");
  const [markPages, setMarkPages] = useState(false);
  return (
    <PdfToolForm
      action="Get the text"
      run={async ({ document, base, pageCount, signal, onProgress }) => {
        const pages = range.trim() ? parsePageRange(range, pageCount)?.map((index) => index + 1) : Array.from({ length: pageCount }, (_, index) => index + 1);
        if (!pages) throw new SettingError(`Enter pages from 1 to ${pageCount}, such as 1, 3-5, or leave it empty.`, "text-pages");
        const { text, empty } = await extractText(document, pages, markPages, signal, onProgress);
        return {
          files: [{ name: `${base}.txt`, blob: new Blob([text], { type: "text/plain;charset=utf-8" }) }],
          title: "Your text is ready",
          summary: empty.length ? `We found no text on ${count(empty.length, "page")}. ${empty.length === 1 ? "It" : "They"} may be blank or a scan.` : "Check the order if the PDF has columns or tables.",
          extra: (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="text-result" className={labelText}>{text.length > PREVIEW ? "Start of the text" : "Text"}</label>
                <CopyButton value={text} />
              </div>
              <Textarea id="text-result" readOnly dir="auto" rows={12} value={text.slice(0, PREVIEW)} />
            </div>
          ),
        };
      }}
    >
      {({ settingError }) => (
        <div className={settingsGrid}>
          <Labelled id="text-pages" label="Pages" help="Leave empty for every page. For example 1, 3-5.">
            <Input id="text-pages" dir="ltr" autoComplete="off" value={range} aria-describedby="text-pages-help text-error" aria-invalid={Boolean(settingError)} onChange={(event) => setRange(event.target.value)} />
            <InlineError id="text-error">{settingError?.message}</InlineError>
          </Labelled>
          <label className={`${labelText} flex min-h-11 items-center gap-2.5 md:self-center`}>
            <input type="checkbox" checked={markPages} onChange={(event) => setMarkPages(event.target.checked)} className="size-5 accent-[var(--color-primary)]" />
            Show where each page starts
          </label>
        </div>
      )}
    </PdfToolForm>
  );
}
