"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { cn } from "@/lib/cn";
import { editorButton, editorInput } from "./editorStyles";
import { MarkLayer } from "./MarkLayer";
import { resizeByHandle, type MarkRect, type PageMark } from "./pageMarks";
import { PageView, type ViewSurface, type ZoomSetting } from "./PageView";

/** One page with buttons to move through the file and zoom. */
export function PageStage({ document, page, pageCount, onPage, onSurface, className, children }: {
  document: PDFDocumentProxy;
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  onSurface?: (surface: ViewSurface | null) => void;
  className?: string;
  children?: (surface: ViewSurface) => ReactNode;
}) {
  const [zoom, setZoom] = useState<ZoomSetting>({ mode: "page" });
  const factor = "factor" in zoom ? zoom.factor ?? 1 : 1;
  return (
    <div className={cn("flex h-[min(38rem,75dvh)] min-h-80 min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--color-border-default)]", className)}>
      <PageView document={document} pageNumber={page} rotation={0} zoom={zoom} label={`Page ${page} of ${pageCount}`} onSurface={onSurface}>{children}</PageView>
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-[var(--color-border-default)] p-1.5">
        <div role="group" aria-label="Pages" className="flex items-center gap-1">
          <button type="button" aria-label="Previous page" className={editorButton} disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft aria-hidden className="size-4" /></button>
          <p aria-live="polite" className="min-w-14 text-center text-sm font-semibold"><span className="sr-only">Page </span>{page} <span aria-hidden>/</span><span className="sr-only">of</span> {pageCount}</p>
          <button type="button" aria-label="Next page" className={editorButton} disabled={page >= pageCount} onClick={() => onPage(page + 1)}><ChevronRight aria-hidden className="size-4" /></button>
        </div>
        <div role="group" aria-label="Zoom" className="flex items-center gap-1">
          <button type="button" aria-label="Zoom out" className={editorButton} disabled={factor <= 1} onClick={() => setZoom({ mode: "page", factor: Math.max(1, factor / 1.4) })}><Minus aria-hidden className="size-4" /></button>
          <button type="button" aria-label="Zoom in" className={editorButton} disabled={factor >= 5} onClick={() => setZoom({ mode: "page", factor: Math.min(5, factor * 1.4) })}><Plus aria-hidden className="size-4" /></button>
        </div>
      </div>
    </div>
  );
}

export type StageArea = { id: string; label: string; rect: MarkRect; color: string; opacity: number };

/** Boxes on a page that people can draw, move and resize. Sizes are fractions of the page people see. */
export function AreaLayer({ view, areas, selectedId, mode, draftColor, onSelect, onChange, onDraw, onPlace, onRemove }: {
  view: ViewSurface;
  areas: StageArea[];
  selectedId: string;
  /** "draw": drag to add a box. "place": tap to add one. */
  mode: "draw" | "place" | "none";
  draftColor: string;
  onSelect: (id: string) => void;
  onChange: (id: string, rect: MarkRect) => void;
  onDraw?: (rect: MarkRect) => void;
  onPlace?: (point: { x: number; y: number }) => void;
  onRemove?: (id: string) => void;
}) {
  const marks: PageMark[] = areas.map(({ id, label, rect, color, opacity }) => ({ id, kind: "highlight", label, color, opacity, rect, angle: view.angle, box: view.box }));
  return (
    <MarkLayer
      marks={marks} angle={view.angle} size={{ width: view.width * view.scale, height: view.height * view.scale }}
      selectedId={selectedId} drawing={mode === "draw"} placing={mode === "place"} keepRatio={false} highlight={{ color: draftColor, opacity: 0.4 }}
      onSelect={onSelect} onCommit={(mark) => onChange(mark.id, mark.rect)} onCreateHighlight={(rect) => onDraw?.(rect)} onPlace={(point) => onPlace?.(point)}
      onAction={(id, action) => {
        const area = areas.find((item) => item.id === id);
        if (!area) return;
        const { rect } = area;
        if ("move" in action) onChange(id, { ...rect, x: Math.max(0, Math.min(1 - rect.width, rect.x + action.move.x)), y: Math.max(0, Math.min(1 - rect.height, rect.y + action.move.y)) });
        else if ("resize" in action) onChange(id, resizeByHandle(rect, { x: 1, y: 1 }, { x: rect.width * (action.resize - 1), y: rect.height * (action.resize - 1) }, true));
        else if ("remove" in action) onRemove?.(id);
        else if ("deselect" in action) onSelect("");
        else onSelect(id);
      }}
    />
  );
}

/** The same box as numbers, for anyone who cannot or does not want to drag. */
export function AreaFields({ id, rect, onChange }: { id: string; rect: MarkRect; onChange: (rect: MarkRect) => void }) {
  const fields = [
    ["From left", "x", 0, 1 - rect.width], ["From top", "y", 0, 1 - rect.height], ["Width", "width", 0.01, 1 - rect.x], ["Height", "height", 0.01, 1 - rect.y],
  ] as const;
  return (
    <div role="group" aria-label="Position and size, as a percentage of the page" className="grid grid-cols-2 gap-2">
      {fields.map(([label, key, low, high]) => (
        <label key={key} className="grid gap-1 text-sm font-semibold text-[var(--color-text-primary)]">
          {label} (%)
          <input
            id={`${id}-${key}`} type="number" inputMode="decimal" step={0.5} min={0} max={100} className={editorInput} value={Math.round(rect[key] * 1000) / 10}
            onChange={(event) => { const value = event.target.valueAsNumber / 100; if (Number.isFinite(value)) onChange({ ...rect, [key]: Math.max(low, Math.min(high, value)) }); }}
          />
        </label>
      ))}
    </div>
  );
}

