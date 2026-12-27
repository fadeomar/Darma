"use client";

import { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

export function PageThumbnail({
  document,
  pageNumber,
  rotation,
}: {
  document: PDFDocumentProxy;
  pageNumber: number;
  rotation: number;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [renderedRotation, setRenderedRotation] = useState<number | null>(null);
  const [failedRotation, setFailedRotation] = useState<number | null>(null);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "120px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (!visible || !element) return;
    let active = true;
    let task: RenderTask | undefined;

    async function render(target: HTMLCanvasElement) {
      const page = await document.getPage(pageNumber);
      if (!active) return;

      const angle = (page.rotate + rotation) % 360;
      const full = page.getViewport({ scale: 1, rotation: angle });
      const scale = Math.min(220 / full.width, 250 / full.height);
      const viewport = page.getViewport({ scale, rotation: angle });
      target.width = Math.ceil(viewport.width);
      target.height = Math.ceil(viewport.height);
      task = page.render({ canvas: target, viewport });
      await task.promise;
      if (active) {
        setFailedRotation(null);
        setRenderedRotation(rotation);
      }
    }

    void render(element).catch(() => {
      if (active) setFailedRotation(rotation);
    });

    return () => {
      active = false;
      task?.cancel();
    };
  }, [document, pageNumber, rotation, visible]);

  const ready = renderedRotation === rotation && failedRotation !== rotation;

  return (
    <div ref={frame} className="relative grid aspect-[4/5] w-full place-items-center" aria-hidden="true">
      {!ready && (
        <span className="grid justify-items-center gap-1 text-center text-xs text-[var(--color-text-secondary)]">
          <FileText className="size-6" />
          {failedRotation === rotation ? "Preview unavailable" : "Preview loading"}
        </span>
      )}
      <canvas
        key={rotation}
        ref={canvas}
        width={0}
        height={0}
        className={`absolute inset-0 m-auto max-h-full max-w-full rounded-sm object-contain shadow-sm ${ready ? "visible" : "invisible"}`}
      />
    </div>
  );
}
