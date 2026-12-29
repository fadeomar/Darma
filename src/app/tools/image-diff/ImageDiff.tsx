"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { loadSample, MEGAPIXEL } from "../_shared/raster-tools/raster";
import { checkerboard, controlFocus, imageAccept, useImageSet } from "../_shared/raster-tools/useImageSet";
import { frameFor, type Align, type Rect, type Size } from "./engine";
import type { Reply, Request } from "./compare.worker";

type View = "side-by-side" | "overlay" | "difference";

function draw(canvas: HTMLCanvasElement, bitmap: ImageBitmap, frame: Size, rect: Rect, preview: boolean) {
  const scale = preview ? Math.min(900 / Math.max(frame.width, frame.height), 1) : 1;
  canvas.width = Math.max(1, Math.floor(frame.width * scale));
  canvas.height = Math.max(1, Math.floor(frame.height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: !preview });
  if (!ctx) throw new Error("Could not allocate the comparison frame.");
  ctx.setTransform(canvas.width / frame.width, 0, 0, canvas.height / frame.height, 0, 0);
  ctx.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height);
  return ctx;
}

function pixels(bitmap: ImageBitmap, frame: Size, rect: Rect) {
  const canvas = document.createElement("canvas");
  try {
    return draw(canvas, bitmap, frame, rect, false).getImageData(0, 0, frame.width, frame.height);
  } finally {
    canvas.width = canvas.height = 0;
  }
}

function Preview({ bitmap, frame, rect, label }: { bitmap: ImageBitmap; frame: Size; rect: Rect; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) draw(canvas.current, bitmap, frame, rect, true);
  }, [bitmap, frame, rect]);
  return <canvas ref={canvas} role="img" aria-label={label} className="block h-auto max-h-[55vh] w-full object-contain" />;
}

export default function ImageDiff() {
  const first = useImageSet(1, 8);
  const second = useImageSet(1, 8);
  const a = first.images[0]?.bitmap;
  const b = second.images[0]?.bitmap;
  const [alignment, setAlignment] = useState<Align>("top-left");
  const [view, setView] = useState<View>("side-by-side");
  const [threshold, setThreshold] = useState(0);
  const [opacity, setOpacity] = useState(50);
  const heatmap = useRef<HTMLCanvasElement>(null);
  const example = useRef<HTMLButtonElement>(null);
  const frame = useMemo(() => a && b ? frameFor({ width: a.width, height: a.height }, { width: b.width, height: b.height }, alignment) : null, [a, b, alignment]);
  const [result, setResult] = useState<{ frame: NonNullable<typeof frame>; threshold: number; reply?: Reply; error?: string } | null>(null);
  const [exportError, setExportError] = useState("");
  const active = result?.frame === frame && result.threshold === threshold ? result : null;
  const reply = active?.reply;
  const loading = first.loading || second.loading;
  const tooLarge = frame !== null && frame.width * frame.height > 8 * MEGAPIXEL;

  useEffect(() => {
    if (!a || !b || !frame || tooLarge) return;
    let worker: Worker | undefined;
    const timer = window.setTimeout(() => {
      setResult(null);
      const fail = () => setResult({ frame, threshold, error: "The image comparison failed. Try a smaller pair." });
      try {
        const data: Request = { a: pixels(a, frame, frame.a), b: pixels(b, frame, frame.b), threshold };
        worker = new Worker(new URL("./compare.worker.ts", import.meta.url), { type: "module" });
        worker.onmessage = ({ data }: MessageEvent<Reply>) => {
          setResult({ frame, threshold, reply: data });
          worker?.terminate();
        };
        worker.onerror = () => { fail(); worker?.terminate(); };
        worker.postMessage(data, [data.a.data.buffer, data.b.data.buffer]);
      } catch {
        fail();
        worker?.terminate();
      }
    }, 120);
    return () => { window.clearTimeout(timer); worker?.terminate(); };
  }, [a, b, frame, threshold, tooLarge]);

  useEffect(() => {
    if (!heatmap.current || !reply || view !== "difference") return;
    heatmap.current.width = reply.heatmap.width;
    heatmap.current.height = reply.heatmap.height;
    heatmap.current.getContext("2d")?.putImageData(reply.heatmap, 0, 0);
  }, [reply, view]);

  function save() {
    if (!reply) return;
    const canvas = document.createElement("canvas");
    setExportError("");
    try {
      canvas.width = reply.heatmap.width;
      canvas.height = reply.heatmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not prepare the PNG.");
      ctx.putImageData(reply.heatmap, 0, 0);
      canvas.toBlob((blob) => {
        canvas.width = canvas.height = 0;
        if (blob) downloadBlobFile({ blob, filename: "image-difference.png" });
        else setExportError("Could not save the difference PNG.");
      });
    } catch {
      canvas.width = canvas.height = 0;
      setExportError("Could not prepare the difference PNG.");
    }
  }

  return (
    <Card className="grid min-w-0 gap-5">
      <div className="flex flex-wrap gap-2">
        <Button ref={example} className={controlFocus} variant="secondary" disabled={loading} onClick={() => {
          setExportError("");
          setResult(null);
          void first.load(async () => [await loadSample()], true);
          void second.load(async () => [await loadSample(true)], true);
        }}>Try an example</Button>
        <Button className={controlFocus} variant="ghost" disabled={loading || (!a && !b)} onClick={() => {
          first.edit([]); second.edit([]); setResult(null); setExportError(""); example.current?.focus();
        }}>Clear images</Button>
      </div>
      <p className="text-sm text-[var(--color-text-secondary)]">Choose two static PNG or JPEG files. Your images stay on this device.</p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {[first, second].map((slot, index) => (
          <div key={index} className="grid min-w-0 gap-1">
            <label className="grid min-w-0 gap-1 text-sm font-semibold">
              {index === 0 ? "First image" : "Second image"}
              <Input className={`py-2 ${controlFocus}`} type="file" accept={imageAccept} disabled={loading} onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) { setExportError(""); void slot.load([file], true); }
              }} />
            </label>
            {slot.images[0] && <p className="break-all text-sm">{slot.images[0].name} · {slot.images[0].bitmap.width} × {slot.images[0].bitmap.height} px</p>}
            {slot.error && <p role="alert" className="text-sm text-[var(--color-danger-text)]">{slot.error}</p>}
          </div>
        ))}
      </div>
      <p role="status" className={loading ? "text-sm" : "sr-only"}>{loading ? "Opening images…" : ""}</p>
      {a && b && frame && (
        <>
          <div className="grid min-w-0 gap-3 sm:grid-cols-3">
            <label className="grid min-w-0 gap-1 text-sm font-semibold">View
              <Select className={controlFocus} value={view} onChange={(event) => setView(event.target.value as View)}>
                <option value="side-by-side">Side by side</option><option value="overlay">Overlay</option><option value="difference">Difference</option>
              </Select>
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Image alignment
              <Select className={controlFocus} value={alignment} onChange={(event) => setAlignment(event.target.value as Align)}>
                <option value="top-left">Top left</option><option value="centre">Center</option><option value="scale">Scale second to first</option>
              </Select>
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Threshold ({threshold} of 255)
              <Input className={controlFocus} type="range" min={0} max={255} value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} />
            </label>
          </div>
          {tooLarge ? <p role="alert" className="text-sm text-[var(--color-danger-text)]">The shared frame exceeds 8 megapixels. Try smaller images or scale the second to the first.</p> : (
            <>
              {view === "side-by-side" && <div className="grid min-w-0 grid-cols-2 gap-2">
                <figure className="min-w-0"><figcaption className="mb-1 text-sm">First image</figcaption><div className={checkerboard}><Preview bitmap={a} frame={frame} rect={frame.a} label="Aligned first image" /></div></figure>
                <figure className="min-w-0"><figcaption className="mb-1 text-sm">Second image</figcaption><div className={checkerboard}><Preview bitmap={b} frame={frame} rect={frame.b} label="Aligned second image" /></div></figure>
              </div>}
              {view === "overlay" && <div className="grid gap-3">
                <label className="grid max-w-sm gap-1 text-sm font-semibold">Second image opacity ({opacity}%)
                  <Input className={controlFocus} type="range" min={0} max={100} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} />
                </label>
                <div className={`relative mx-auto w-full max-w-3xl ${checkerboard}`}>
                  <Preview bitmap={a} frame={frame} rect={frame.a} label="First image underlay" />
                  <div className="absolute inset-0" style={{ opacity: opacity / 100 }}><Preview bitmap={b} frame={frame} rect={frame.b} label="Second image overlay" /></div>
                </div>
              </div>}
              {view === "difference" && reply && <canvas ref={heatmap} role="img" aria-label="Difference heatmap" className={`mx-auto block h-auto max-h-[55vh] max-w-full object-contain ${checkerboard}`} />}
              {(active?.error || exportError) && <p role="alert" className="text-sm text-[var(--color-danger-text)]">{active?.error || exportError}</p>}
              <p role="status" className="text-sm text-[var(--color-text-secondary)]">
                {reply ? `${reply.changed.toLocaleString("en-US")} of ${reply.total.toLocaleString("en-US")} pixels changed (${(reply.changed / reply.total * 100).toFixed(2)}%).` : active?.error ? "" : "Comparing images…"}
              </p>
              <div><Button className={controlFocus} disabled={!reply || loading} onClick={save}>Download difference PNG</Button></div>
            </>
          )}
        </>
      )}
    </Card>
  );
}
