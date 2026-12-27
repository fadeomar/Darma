"use client";

import { useState } from "react";
import { openPdfInWorker } from "@/features/pdf/openPdf";
import { releaseCanvas, renderPdfPage } from "@/features/pdf/renderPage";
import { PageThumbnail } from "@/features/pdf/page/PageThumbnail";
import { PageRange, readPages } from "@/features/pdf/ui/PageRange";
import { PdfToolForm } from "@/features/pdf/ui/PdfToolForm";
import { count, secondaryText } from "@/features/pdf/ui/parts";
import { makeGray } from "./makeGray";

/** Pages that still show a clear colour, so nobody finds out at the printer. */
async function colouredPages(blob: Blob, pages: number[], signal: AbortSignal, onPage: () => void) {
  const { task, close } = await openPdfInWorker(new Uint8Array(await blob.arrayBuffer()));
  const found: number[] = [];
  try {
    const document = await task.promise;
    for (const number of pages) {
      const { canvas, width, height } = await renderPdfPage(document, number, 40, signal);
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
      let strong = 0;
      for (let at = 0; at < data.length; at += 4) if (Math.max(data[at], data[at + 1], data[at + 2]) - Math.min(data[at], data[at + 1], data[at + 2]) > 24) strong += 1;
      if (strong > 3) found.push(number);
      releaseCanvas(canvas);
      onPage();
    }
  } finally { close(); }
  return found;
}

export default function GrayscalePdf() {
  const [range, setRange] = useState("");
  return (
    <PdfToolForm
      action="Make greyscale"
      run={async ({ file, base, pageCount, signal, onProgress }) => {
        const pages = readPages(range, pageCount, "gray-pages");
        const total = pageCount + pages.length;
        const { blob } = await makeGray(await file.arrayBuffer(), pages.length === pageCount ? [] : pages, signal, (done) => onProgress(Math.min(done, pageCount), total));
        let checked = 0;
        const left = await colouredPages(blob, pages, signal, () => onProgress(pageCount + ++checked, total));
        return {
          files: [{ name: `${base}-greyscale.pdf`, blob }], title: left.length ? "Your PDF is ready, with some colour left" : "Your PDF is ready",
          summary: left.length ? `We could not change every colour on page ${left.slice(0, 12).join(", ")}${left.length > 12 ? " and more" : ""}. To print it all in grey, also choose black and white in your printer settings.` : `We checked ${count(pages.length, "page")} and found no colour left. Text can still be selected.`,
        };
      }}
    >
      {({ document, pageCount, settingError }) => (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="space-y-3">
            <PageRange id="gray-pages" value={range} error={settingError} onChange={setRange} />
            {range.trim() ? <p className={secondaryText}>Changing only some pages leaves out bookmarks and form fields. Leave the box empty to keep them.</p> : null}
          </div>
          <figure className="mx-auto w-full max-w-48">
            <div className="grayscale"><PageThumbnail document={document} pageNumber={1} rotation={0} /></div>
            <figcaption className={`${secondaryText} text-center`}>How page 1{pageCount > 1 ? ` of ${pageCount}` : ""} will look</figcaption>
          </figure>
        </div>
      )}
    </PdfToolForm>
  );
}
