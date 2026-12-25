"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
import { editorButton } from "./editorStyles";
import { framePoints, rotationAngle, type MarkSurface, type PageBox } from "./pageMarks";

/** `factor` magnifies the fit, so pages of different sizes keep the same relative zoom. */
export type ZoomSetting = { mode: "width" | "page"; factor?: number } | { mode: "custom"; scale: number };

export type ViewSurface = MarkSurface & {
  /** Page size in PDF points as shown, and the CSS pixels drawn per point. */
  width: number;
  height: number;
  scale: number;
};

type Loaded = { key: string; page: PDFPageProxy; angle: number; box: PageBox };

const PADDING = 20;

/** A scrollable PDF page. Children are laid over the page in the same box. */
export function PageView({
  document, pageNumber, rotation, zoom, holdFit = false, label, onSurface, onBackgroundClick, children,
}: {
  document: PDFDocumentProxy;
  pageNumber: number;
  rotation: number;
  zoom: ZoomSetting;
  /** Keeps the fitted zoom while a sheet or keyboard covers part of the view. */
  holdFit?: boolean;
  label: string;
  onSurface?: (surface: ViewSurface | null) => void;
  onBackgroundClick?: () => void;
  children?: (surface: ViewSurface) => ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const hold = useRef(holdFit);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState("");
  const [drawn, setDrawn] = useState("");
  const [attempt, setAttempt] = useState(0);
  const key = `${pageNumber}/${rotation}/${attempt}`;
  const current = loaded?.key === key ? loaded : null;

  useLayoutEffect(() => { hold.current = holdFit; });

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    // The border box ignores scrollbars, so fitting cannot feed back into itself.
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.borderBoxSize[0].inlineSize);
      const height = Math.floor(entry.borderBoxSize[0].blockSize);
      const held = hold.current;
      setSize((current) => held && current.width === width ? current : { width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    void document.getPage(pageNumber).then((page) => {
      if (!active) return;
      const box = [page.view[0], page.view[1], page.view[2], page.view[3]] as PageBox;
      setLoaded({ key, page, box, angle: rotationAngle(page.rotate + rotation) });
    }).catch(() => {
      if (active) setFailed(key);
    });
    return () => { active = false; };
  }, [document, pageNumber, rotation, key]);

  let surface: ViewSurface | null = null;
  if (current && size.width > 0) {
    const points = framePoints(current.box, current.angle);
    const byWidth = Math.max(0.05, (size.width - PADDING * 2 - 16) / points.width);
    const byHeight = Math.max(0.05, (size.height - PADDING * 2) / points.height);
    const scale = zoom.mode === "custom" ? zoom.scale : (zoom.mode === "width" ? byWidth : Math.min(byWidth, byHeight)) * (zoom.factor ?? 1);
    surface = { angle: current.angle, box: current.box, aspect: points.width / points.height, ...points, scale };
  }
  const scale = surface?.scale ?? 0;
  const angle = surface?.angle ?? 0;

  // Zooms around the middle of the view instead of the top-left corner.
  const lastScale = useRef(0);
  useLayoutEffect(() => {
    const element = stage.current;
    const previous = lastScale.current;
    lastScale.current = scale;
    if (!element || !previous || !scale || previous === scale) return;
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = element;
    const ratio = scale / previous;
    element.scrollTo((scrollLeft + clientWidth / 2) * ratio - clientWidth / 2, (scrollTop + clientHeight / 2) * ratio - clientHeight / 2);
  }, [scale]);

  const report = useRef(onSurface);
  useEffect(() => { report.current = onSurface; });
  useEffect(() => {
    report.current?.(surface);
    // The surface object is rebuilt each render; these values identify it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, scale]);

  // Renders off screen and swaps, so zooming never blanks the page under the marks.
  useEffect(() => {
    if (!current || !scale) return;
    let active = true;
    let task: RenderTask | undefined;
    const timer = window.setTimeout(() => {
      const visual = current.page.getViewport({ scale, rotation: current.angle });
      const ratio = Math.min(window.devicePixelRatio || 1, 2, 3000 / Math.max(visual.width, visual.height));
      const viewport = current.page.getViewport({ scale: scale * ratio, rotation: current.angle });
      const buffer = window.document.createElement("canvas");
      buffer.width = Math.max(1, Math.ceil(viewport.width));
      buffer.height = Math.max(1, Math.ceil(viewport.height));
      task = current.page.render({ canvas: buffer, viewport });
      task.promise.then(() => {
        const target = canvas.current;
        if (!active || !target) return;
        target.width = buffer.width;
        target.height = buffer.height;
        target.getContext("2d")!.drawImage(buffer, 0, 0);
        setDrawn(current.key);
      }).catch((error: unknown) => {
        if (active && !(error instanceof Error && error.name === "RenderingCancelledException")) setFailed(current.key);
      });
    }, 60);
    return () => {
      active = false;
      window.clearTimeout(timer);
      task?.cancel();
    };
  }, [current, scale, angle]);

  const error = failed === key;
  const ready = Boolean(surface) && drawn === key;

  return (
    <div
      ref={stage}
      tabIndex={0}
      role="region"
      aria-label="Scrollable PDF page"
      className="relative flex min-h-40 min-w-0 flex-1 overflow-auto overscroll-contain bg-[var(--color-surface-subtle)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-primary)]"
      style={{ padding: PADDING }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onBackgroundClick?.();
      }}
    >
      {!ready && !error && <p role="status" className="absolute inset-x-0 top-4 text-center text-sm text-[var(--color-text-secondary)]">Loading page…</p>}
      {error && (
        <div role="alert" className="m-auto grid justify-items-center gap-2 text-center text-sm">
          <p>This page could not be shown.</p>
          <button type="button" className={editorButton} onClick={() => { setFailed(""); setAttempt(attempt + 1); }}>Try again</button>
        </div>
      )}
      {surface && !error && (
        // m-auto centres a small page and still lets a large one scroll to every edge.
        <div className="relative m-auto shrink-0 shadow-md" style={{ width: surface.width * scale, height: surface.height * scale }}>
          <canvas
            ref={canvas}
            aria-label={label}
            role="img"
            className={`block h-full w-full bg-white ${ready ? "" : "invisible"}`}
          />
          {ready && children?.(surface)}
        </div>
      )}
    </div>
  );
}
