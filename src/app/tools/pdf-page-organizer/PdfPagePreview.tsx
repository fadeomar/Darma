"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Minus, PenLine, Plus, X } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { editorButton, editorPrimary } from "@/features/pdf/page/editorStyles";
import { MarkShapes } from "@/features/pdf/page/MarkLayer";
import type { PageMark } from "@/features/pdf/page/pageMarks";
import { PageView } from "@/features/pdf/page/PageView";

/** Read-only preview. Changes happen in the page editor. */
export function PdfPagePreview({
  document, pageNumber, rotation, position, total, source, marks, onStep, onEdit, onClose,
}: {
  document: PDFDocumentProxy;
  pageNumber: number;
  rotation: number;
  position: number;
  total: number;
  source: string;
  marks: PageMark[];
  onStep: (offset: number) => void;
  onEdit: () => void;
  onClose?: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const caption = `Page ${position} of ${total}`;

  return (
    <section aria-label="Page preview" className="flex h-full min-w-0 flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">Page preview</h2>
          <p className="truncate text-xs text-[var(--color-text-secondary)]" title={source}>
            <span aria-live="polite">{caption}</span> · {source} · Source page {pageNumber}
          </p>
        </div>
        {onClose && <button type="button" data-autofocus aria-label="Close preview" onClick={onClose} className={editorButton}><X aria-hidden className="size-4" /></button>}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" aria-label="Previous preview page" className={editorButton} disabled={position <= 1} onClick={() => onStep(-1)}><ChevronLeft aria-hidden className="size-4" /></button>
        <button type="button" aria-label="Next preview page" className={editorButton} disabled={position >= total} onClick={() => onStep(1)}><ChevronRight aria-hidden className="size-4" /></button>
        <button type="button" aria-label="Zoom out" className={editorButton} disabled={zoom <= 0.5} onClick={() => setZoom(zoom - 0.25)}><Minus aria-hidden className="size-4" /></button>
        <button type="button" aria-label="Zoom in" className={editorButton} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.25)}><Plus aria-hidden className="size-4" /></button>
        <button type="button" aria-label="Fit width" title="Fit width" className={editorButton} disabled={zoom === 1} onClick={() => setZoom(1)}>Fit</button>
        <button type="button" className={`${editorPrimary} ml-auto`} onClick={onEdit}><PenLine aria-hidden className="size-4" /> Edit page</button>
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-lg border border-[var(--color-border-default)]">
        <PageView
          document={document}
          pageNumber={pageNumber}
          rotation={rotation}
          zoom={{ mode: "width", factor: zoom }}
          label={`PDF preview, ${caption}`}
        >
          {(surface) => <MarkShapes marks={marks} angle={surface.angle} />}
        </PageView>
      </div>
    </section>
  );
}
