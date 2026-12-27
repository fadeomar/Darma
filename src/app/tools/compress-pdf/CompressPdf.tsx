"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { openPdfFile } from "@/features/pdf/pdfFile";
import { canvasToBlob, releaseCanvas, renderPdfPage } from "@/features/pdf/renderPage";
import { PdfToolForm } from "@/features/pdf/ui/PdfToolForm";
import { Choices, count, formatBytes, secondaryText } from "@/features/pdf/ui/parts";
import { compressPdf, type CompressLevel } from "./engine";

const OPTIONS: ReadonlyArray<{ value: CompressLevel; title: string; help: string }> = [
  { value: "small", title: "Smallest file", help: "For email and quick sharing. Photos lose some detail." },
  { value: "balanced", title: "Balanced", help: "Good on screen and for everyday printing." },
  { value: "best", title: "Best quality", help: "For good prints. Saves less." },
];

async function picture(document: PDFDocumentProxy, signal: AbortSignal) {
  const { canvas } = await renderPdfPage(document, 1, 110, signal);
  try {
    return URL.createObjectURL(await canvasToBlob(canvas, "image/png"));
  } finally {
    releaseCanvas(canvas);
  }
}

function Comparison({ before, after }: { before: string; after: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
      {[["Before", before], ["After", after]].map(([label, url]) => (
        <figure key={label} className="min-w-0 space-y-1.5">
          <figcaption className={secondaryText}>Page 1, {label.toLowerCase()}</figcaption>
          {/* eslint-disable-next-line @next/next/no-img-element -- made in the browser, nothing to optimise */}
          <img src={url} alt={`Page 1 ${label.toLowerCase()} compressing`} className="w-full border border-[var(--color-border-default)] bg-white" />
        </figure>
      ))}
    </div>
  );
}

export default function CompressPdf() {
  const [level, setLevel] = useState<CompressLevel>("balanced");
  const urls = useRef<string[]>([]);
  const release = () => { for (const url of urls.current.splice(0)) URL.revokeObjectURL(url); };
  useEffect(() => release, []);
  return (
    <PdfToolForm
      action="Compress PDF"
      run={async ({ file, base, document, signal, onProgress }) => {
        release();
        const { blob, images, changed } = await compressPdf(await file.arrayBuffer(), level, signal, onProgress);
        const saved = 1 - blob.size / file.size;
        if (saved < 0.01) {
          return { files: [], title: "This PDF is already small", summary: images ? "We could not make its pictures much smaller, so keep your original file." : "It has no pictures to make smaller, so keep your original file." };
        }
        const small = await openPdfFile(new File([blob], "result.pdf"), signal);
        try {
          for (const source of [document, small.document]) urls.current.push(await picture(source, signal));
        } finally {
          small.close();
        }
        const [before, after] = urls.current;
        return {
          files: [{ name: `${base}-compressed.pdf`, blob }],
          title: `Your PDF is ${Math.round(saved * 100)}% smaller`,
          summary: `It was ${formatBytes(file.size)} and is now ${formatBytes(blob.size)}. We changed ${count(changed, "picture")} of ${images}. Text is not changed.`,
          extra: <Comparison before={before} after={after} />,
        };
      }}
    >
      {() => <Choices legend="File size or quality" name="compress-level" value={level} options={OPTIONS} onChange={(value) => setLevel(value)} />}
    </PdfToolForm>
  );
}
