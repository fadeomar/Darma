"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { checkerboard, controlFocus, imageAccept, samples, useImageSet, type SelectedImage } from "../_shared/raster-tools/useImageSet";
import { fitRaster, stitchLayout, type Alignment, type Direction } from "./stitchGeometry";

function draw(canvas: HTMLCanvasElement, images: SelectedImage[], layout: ReturnType<typeof stitchLayout>, maxSide: number, fill: string) {
  const size = fitRaster(layout, maxSide);
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("The browser could not allocate the preview.");
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size.width, size.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.setTransform(size.width / layout.width, 0, 0, size.height / layout.height, 0, 0);
  layout.placements.forEach((rect, index) => ctx.drawImage(images[index].bitmap, rect.x, rect.y, rect.width, rect.height));
}

export default function ImageStitcher() {
  const { images, load, loading, error, edit } = useImageSet(10, 24);
  const [direction, setDirection] = useState<Direction>("horizontal");
  const [alignment, setAlignment] = useState<Alignment>("center");
  const [spacing, setSpacing] = useState(0);
  const [transparent, setTransparent] = useState(true);
  const [color, setColor] = useState("#ffffff");
  const [format, setFormat] = useState("png");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const nextFocus = useRef<HTMLElement | null>(null);
  const layout = useMemo(() => images.length ? stitchLayout(images.map(({ bitmap }) => bitmap), direction, spacing, alignment) : null, [images, direction, spacing, alignment]);
  const size = layout && fitRaster(layout);
  const fill = transparent ? format === "png" ? "" : "#ffffff" : color;
  const busy = loading || saving;

  useEffect(() => {
    if (layout && preview.current) draw(preview.current, images, layout, 900, fill);
  }, [images, layout, fill]);

  useEffect(() => {
    nextFocus.current?.focus();
    nextFocus.current = null;
  }, [images]);

  // Moving to either end disables the button that was just pressed, so hand focus to its neighbour.
  function move(index: number, step: number, button: HTMLButtonElement) {
    const target = index + step;
    const atEnd = target === 0 || target === images.length - 1;
    if (atEnd) nextFocus.current = (step < 0 ? button.nextElementSibling : button.previousElementSibling) as HTMLElement | null;
    setOrderStatus(`${images[index].name} moved to position ${target + 1} of ${images.length}.`);
    const next = images.slice();
    [next[index], next[index + step]] = [next[index + step], next[index]];
    edit(next);
  }

  async function save() {
    if (busy || !layout) return;
    setSaving(true);
    setSaveError("");
    const output = document.createElement("canvas");
    try {
      draw(output, images, layout, 4096, fill);
      const mime = format === "png" ? "image/png" : "image/jpeg";
      const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, mime, 0.92));
      if (blob?.type !== mime) throw new Error("The browser could not export this format.");
      downloadBlobFile({ blob, filename: `stitched-image.${format}` });
    } catch (failure) {
      setSaveError(failure instanceof Error ? failure.message : "Could not download the image.");
    } finally {
      output.width = output.height = 0;
      setSaving(false);
    }
  }

  return (
    <Card className="grid min-w-0 gap-5" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      if (!busy) void load(Array.from(event.dataTransfer.files));
    }}>
      <div className="flex flex-wrap gap-2">
        <input ref={fileInput} type="file" accept={imageAccept} multiple hidden onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void load(files);
        }} />
        <Button ref={add} className={controlFocus} disabled={busy} onClick={() => fileInput.current?.click()}>Add images</Button>
        <Button className={controlFocus} variant="secondary" disabled={busy} onClick={() => void load(samples, true)}>Try an example</Button>
        <Button className={controlFocus} variant="ghost" disabled={busy || !images.length} onClick={() => { edit([]); setSaveError(""); add.current?.focus(); }}>Clear images</Button>
      </div>
      <p className="text-sm text-[var(--color-text-secondary)]">Choose or drop up to 10 static PNG or JPEG files. The images stay on this device.</p>
      <p role="status" className={loading ? "text-sm" : "sr-only"}>{loading ? "Opening images…" : orderStatus}</p>
      {(error || saveError) && <p role="alert" className="text-sm text-[var(--color-danger-text)]">{error || saveError}</p>}
      {layout && size && (
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
          <figure className="min-w-0">
            <div className="flex min-h-24 min-w-0 justify-center rounded border border-[var(--color-border-default)] p-2">
              <canvas ref={preview} role="img" aria-label="Stitched image preview" className={`h-auto max-h-[54vh] max-w-full self-center object-contain ${checkerboard}`} />
            </div>
            <figcaption className="mt-2 text-sm text-[var(--color-text-secondary)]">Output {size.width} × {size.height} px{size.width !== layout.width || size.height !== layout.height ? ` (scaled from ${layout.width} × ${layout.height} px)` : ""}.</figcaption>
          </figure>
          <div className="grid min-w-0 gap-4">
            <fieldset className="grid min-w-0 gap-2" disabled={busy}>
              <legend className="mb-2 font-semibold">Image order</legend>
              {images.map((image, index) => (
                <div className="grid min-w-0 gap-1.5 rounded border border-[var(--color-border-default)] p-2" key={image.key}>
                  <span className="break-all text-sm">{index + 1}. {image.name}</span>
                  <div className="flex flex-wrap gap-1">
                    <Button className={controlFocus} size="sm" variant="outline" disabled={index === 0} aria-label={`Move image ${index + 1} earlier`} onClick={(event) => move(index, -1, event.currentTarget)}>Earlier</Button>
                    <Button className={controlFocus} size="sm" variant="outline" disabled={index === images.length - 1} aria-label={`Move image ${index + 1} later`} onClick={(event) => move(index, 1, event.currentTarget)}>Later</Button>
                    <Button className={controlFocus} size="sm" variant="ghost" aria-label={`Remove image ${index + 1}`} onClick={() => { nextFocus.current = add.current; setOrderStatus(`${image.name} removed.`); edit(images.filter((entry) => entry !== image)); }}>Remove</Button>
                  </div>
                </div>
              ))}
            </fieldset>
            <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2" disabled={busy}>
              <legend className="mb-2 font-semibold">Layout and export</legend>
              <label className="grid min-w-0 gap-1 text-sm font-semibold">Direction
                <Select className={controlFocus} value={direction} onChange={(event) => setDirection(event.target.value as Direction)}>
                  <option value="horizontal">Horizontal</option><option value="vertical">Vertical</option>
                </Select>
              </label>
              <label className="grid min-w-0 gap-1 text-sm font-semibold">Alignment
                <Select className={controlFocus} value={alignment} onChange={(event) => setAlignment(event.target.value as Alignment)}>
                  <option value="start">{direction === "horizontal" ? "Top" : "Left"}</option><option value="center">Center</option>
                  <option value="end">{direction === "horizontal" ? "Bottom" : "Right"}</option>
                </Select>
              </label>
              <label className="grid min-w-0 gap-1 text-sm font-semibold">Spacing (px)
                <Input className={controlFocus} type="number" min={0} max={256} value={spacing} onChange={(event) => setSpacing(Math.max(0, Math.min(256, Math.round(Number(event.target.value) || 0))))} />
              </label>
              <label className="grid min-w-0 gap-1 text-sm font-semibold">Background
                <Select className={controlFocus} value={transparent ? "transparent" : "solid"} onChange={(event) => setTransparent(event.target.value === "transparent")}>
                  <option value="transparent">Transparent</option><option value="solid">Solid color</option>
                </Select>
              </label>
              {!transparent && <label className="grid gap-1 text-sm font-semibold">Background color
                <Input className={controlFocus} type="color" value={color} onChange={(event) => setColor(event.target.value)} />
              </label>}
              <label className="grid min-w-0 gap-1 text-sm font-semibold">File format
                <Select className={controlFocus} value={format} onChange={(event) => setFormat(event.target.value)}>
                  <option value="png">PNG</option><option value="jpg">JPEG</option>
                </Select>
              </label>
            </fieldset>
            {transparent && format === "jpg" && <p className="text-sm text-[var(--color-text-secondary)]">JPEG fills transparent areas with white.</p>}
            <Button className={controlFocus} loading={saving} disabled={loading} onClick={() => void save()}>Download {format === "png" ? "PNG" : "JPEG"}</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
