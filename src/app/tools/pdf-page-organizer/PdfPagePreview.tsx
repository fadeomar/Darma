"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

const control = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-2 text-sm font-semibold enabled:hover:bg-[var(--color-control-hover)] disabled:opacity-50";

export function PdfPagePreview({
  document, pageId, pageNumber, rotation, position, total, source, onStep, onClose,
}: {
  document: PDFDocumentProxy;
  pageId: string;
  pageNumber: number;
  rotation: number;
  position: number;
  total: number;
  source: string;
  onStep: (offset: number) => void;
  onClose?: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [result, setResult] = useState<{ key: string; failed: boolean } | null>(null);
  const renderKey = `${pageId}/${rotation}/${width}/${zoom}`;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width < 1) return;
    let active = true;
    let pending: RenderTask | undefined;

    async function render(target: HTMLCanvasElement) {
      const page = await document.getPage(pageNumber);
      if (!active) return;

      const angle = (page.rotate + rotation) % 360;
      const base = page.getViewport({ scale: 1, rotation: angle });
      const scale = Math.min(width / base.width, 1200 / base.height) * zoom / 100;
      const visual = page.getViewport({ scale, rotation: angle });
      const ratio = Math.min(window.devicePixelRatio || 1, 2, 2048 / Math.max(visual.width, visual.height));
      const viewport = page.getViewport({ scale: scale * ratio, rotation: angle });

      target.style.width = `${visual.width}px`;
      target.style.height = `${visual.height}px`;
      target.width = Math.max(1, Math.ceil(viewport.width));
      target.height = Math.max(1, Math.ceil(viewport.height));
      pending = page.render({ canvas: target, viewport });
      await pending.promise;
      if (active) setResult({ key: renderKey, failed: false });
    }

    void render(canvas).catch(() => {
      if (active) setResult({ key: renderKey, failed: true });
    });

    return () => {
      active = false;
      pending?.cancel();
    };
  }, [document, pageNumber, rotation, width, zoom, renderKey]);

  const ready = result?.key === renderKey && !result.failed;
  const failed = result?.key === renderKey && result.failed;
  const caption = `Page ${position} of ${total}`;

  return (
    <section aria-label="Page preview" className="flex h-full min-w-0 flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Page preview</h2>
          <p className="text-sm text-[var(--color-text-secondary)]" aria-live="polite">{caption}</p>
          <p className="truncate text-xs text-[var(--color-text-secondary)]" title={source}>{source} · Source page {pageNumber}</p>
        </div>
        {onClose && <button type="button" aria-label="Close preview" onClick={onClose} className={control}><X aria-hidden className="size-4" /></button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Preview pages" className="flex gap-1">
          <button type="button" aria-label="Previous preview page" className={control} disabled={position <= 1} onClick={() => onStep(-1)}><ChevronLeft aria-hidden className="size-4" /></button>
          <button type="button" aria-label="Next preview page" className={control} disabled={position >= total} onClick={() => onStep(1)}><ChevronRight aria-hidden className="size-4" /></button>
        </div>
        <div role="group" aria-label="Preview zoom" className="flex gap-1">
          <button type="button" aria-label="Zoom out" className={control} disabled={zoom <= 50} onClick={() => setZoom(zoom - 25)}><Minus aria-hidden className="size-4" /></button>
          <button type="button" aria-label={`Reset zoom, currently ${zoom}%`} className={control} onClick={() => setZoom(100)}>{zoom}%</button>
          <button type="button" aria-label="Zoom in" className={control} disabled={zoom >= 200} onClick={() => setZoom(zoom + 25)}><Plus aria-hidden className="size-4" /></button>
        </div>
      </div>
      <div
        ref={stageRef}
        tabIndex={0}
        aria-label="Scrollable PDF preview"
        className="relative min-h-48 min-w-0 flex-1 overflow-auto overscroll-contain rounded-lg [scrollbar-gutter:stable] border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)]"
      >
        {width > 0 && !ready && <p role="status" className="p-4 text-sm text-[var(--color-text-secondary)]">{failed ? "Preview unavailable." : "Loading page…"}</p>}
        <canvas
          key={renderKey}
          ref={canvasRef}
          width={0}
          height={0}
          aria-label={`PDF preview, ${caption}`}
          className={`mx-auto block max-w-none bg-white ${ready ? "visible" : "hidden"}`}
        />
      </div>
    </section>
  );
}
