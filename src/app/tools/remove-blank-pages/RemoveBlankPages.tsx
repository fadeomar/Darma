"use client";

import { useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button, InlineError, Select } from "@/components/ui";
import { loadEditablePdf } from "@/features/pdf/editPdf";
import { PageThumbnail } from "@/features/pdf/page/PageThumbnail";
import { releaseCanvas, renderPdfPage } from "@/features/pdf/renderPage";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Check, count, Labelled, secondaryText } from "@/features/pdf/ui/parts";
import { createOrganizedPdf } from "../pdf-page-organizer/pdfPages";
import { inkShare, SENSITIVITY, type Sensitivity } from "./findBlank";

type Details = { shares: number[] };

async function measure(document: PDFDocumentProxy, pageCount: number): Promise<Details> {
  const shares: number[] = [];
  const { signal } = new AbortController();
  for (let number = 1; number <= pageCount; number += 1) {
    const { canvas, width, height } = await renderPdfPage(document, number, 60, signal);
    shares.push(inkShare(canvas.getContext("2d")!.getImageData(0, 0, width, height).data, width, height));
    releaseCanvas(canvas);
  }
  return { shares };
}

export default function RemoveBlankPages() {
  const [level, setLevel] = useState<Sensitivity>("normal");
  // Nothing is chosen until the person chooses it.
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  const [details, setDetails] = useState<Details | null>(null);
  const [everyPage, setEveryPage] = useState(false);
  const found = details?.shares.flatMap((share, at) => share <= SENSITIVITY[level] ? [at + 1] : []) ?? [];
  return (
    <PdfToolForm<Details>
      action={`Remove ${count(chosen.size, "page")}`}
      keepOpen
      canRun={chosen.size > 0}
      inspect={({ document, pageCount }) => measure(document, pageCount)}
      onOpen={(next) => { setDetails(next); setChosen(new Set()); setEveryPage(false); }}
      run={async ({ file, base, pageCount }) => {
        if (chosen.size >= pageCount) throw new SettingError("Keep at least one page.", "blank-level");
        const source = await loadEditablePdf(await file.arrayBuffer());
        const kept = Array.from({ length: pageCount }, (_, index) => index).filter((index) => !chosen.has(index + 1));
        const bytes = await createOrganizedPdf(kept.map((index) => ({ id: String(index), sourceId: "file", index, rotation: 0 })), new Map([["file", source]]));
        return { files: [{ name: `${base}-no-blanks.pdf`, blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }) }], title: "Your PDF is ready", summary: `Removed ${count(chosen.size, "page")}. ${count(kept.length, "page")} left. Bookmarks and form fields are not kept.` };
      }}
    >
      {({ document, pageCount, settingError, changed }) => {
        const shown = everyPage ? Array.from({ length: pageCount }, (_, at) => at + 1) : found;
        const toggle = (page: number) => { const next = new Set(chosen); if (!next.delete(page)) next.add(page); setChosen(next); };
        return (
          <div className="space-y-4">
            <div className="max-w-md">
              <Labelled id="blank-level" label="What counts as blank" help="Scans often have specks and shadows.">
                <Select id="blank-level" value={level} aria-describedby="blank-level-help blank-error" onChange={(event) => { setLevel(event.target.value as Sensitivity); setChosen(new Set()); }}><option value="strict">Completely empty pages</option><option value="normal">Empty, or with a few specks</option><option value="loose">Nearly empty, such as only a page number</option></Select>
              </Labelled>
            </div>
            <div role="status">
              <p className="font-bold text-[var(--color-text-primary)]">{found.length ? `${count(found.length, "page")} may be blank: ${found.slice(0, 20).join(", ")}${found.length > 20 ? " and more" : ""}` : "We found no blank pages."}</p>
              {found.length ? <p className={secondaryText}>Look at each one, then choose the pages to remove. A faint signature or pencil mark can be hard to see.</p> : <p className={secondaryText}>Try another setting, or show every page and choose for yourself.</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {found.length ? <Button size="sm" variant="secondary" onClick={() => { setChosen(new Set(found)); changed(); }}>Choose all {found.length} found</Button> : null}
              {chosen.size ? <Button size="sm" variant="secondary" onClick={() => { setChosen(new Set()); changed(); }}>Choose none</Button> : null}
              <Check checked={everyPage} onChange={setEveryPage}>Show every page</Check>
            </div>
            {shown.length ? (
              <ul className="grid max-h-[36rem] grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-3 overflow-y-auto p-1">
                {shown.map((page) => (
                  <li key={page}>
                    <label className={`block cursor-pointer rounded-lg border p-2 has-[:focus-visible]:shadow-[var(--focus-ring)] ${chosen.has(page) ? "border-[var(--color-danger)] bg-[var(--color-danger-bg)]" : "border-[var(--color-border-default)]"}`}>
                      <PageThumbnail document={document} pageNumber={page} rotation={0} />
                      <span className="mt-1 flex min-h-8 items-center gap-2 text-sm font-semibold text-[var(--color-text-primary)]"><input type="checkbox" checked={chosen.has(page)} onChange={() => toggle(page)} className="size-5 accent-[var(--color-primary)] focus-visible:outline-none" /><span><span className="sr-only">Remove </span>Page {page}</span></span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : null}
            <InlineError id="blank-error">{settingError?.message}</InlineError>
          </div>
        );
      }}
    </PdfToolForm>
  );
}
