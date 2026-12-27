"use client";

import { useState } from "react";
import { InlineError, Input } from "@/components/ui";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Choices, count, Labelled, settingsGrid } from "@/features/pdf/ui/parts";
import { missingPages, pageGroups, splitPdf, type SplitMode } from "./engine";

const MODES = [
  { value: "ranges", title: "Page ranges", help: "You choose which pages go in each new PDF." },
  { value: "every", title: "Equal parts", help: "A new PDF after every few pages." },
  { value: "single", title: "One PDF for each page" },
] as const;

export default function SplitPdf() {
  const [mode, setMode] = useState<SplitMode>("ranges");
  const [ranges, setRanges] = useState("");
  const [every, setEvery] = useState("2");
  return (
    <PdfToolForm
      action="Split PDF"
      run={async ({ file, base, pageCount, signal, onProgress }) => {
        const groups = pageGroups(mode, mode === "ranges" ? ranges : every, pageCount);
        if (!groups) {
          throw mode === "every"
            ? new SettingError(pageCount === 1 ? "This PDF has one page, so there is nothing to split." : `Enter a number from 1 to ${pageCount - 1}.`, "split-every")
            : new SettingError(`Enter pages from 1 to ${pageCount}, such as 1-3, 4-6.`, "split-ranges");
        }
        const files = await splitPdf(await file.arrayBuffer(), groups, base, signal, onProgress);
        const missing = missingPages(groups, pageCount);
        return {
          files,
          zipName: `${base}-split.zip`,
          title: files.length === 1 ? "Your PDF is ready" : `Your ${files.length} PDFs are ready`,
          summary: missing.length ? `${count(missing.length, "page")} not included, because no range has ${missing.length === 1 ? "it" : "them"}.` : "Every page is included.",
        };
      }}
    >
      {({ pageCount, settingError }) => (
        <div className={settingsGrid}>
          <Choices legend="How to split" name="split-mode" value={mode} options={MODES} onChange={(value) => setMode(value)} />
          {mode === "ranges" ? (
            <Labelled id="split-ranges" label="Pages for each new PDF" help={`Put a comma between new PDFs. For example, 1-3, 4-6 makes two. This file has ${count(pageCount, "page")}.`}>
              <Input id="split-ranges" dir="ltr" autoComplete="off" value={ranges} aria-describedby="split-ranges-help split-error" aria-invalid={settingError?.field === "split-ranges"} onChange={(event) => setRanges(event.target.value)} />
              <InlineError id="split-error">{settingError?.message}</InlineError>
            </Labelled>
          ) : mode === "every" ? (
            <Labelled id="split-every" label="Pages in each new PDF">
              <Input id="split-every" inputMode="numeric" autoComplete="off" value={every} aria-describedby="split-error" aria-invalid={settingError?.field === "split-every"} onChange={(event) => setEvery(event.target.value)} />
              <InlineError id="split-error">{settingError?.message}</InlineError>
            </Labelled>
          ) : null}
        </div>
      )}
    </PdfToolForm>
  );
}
