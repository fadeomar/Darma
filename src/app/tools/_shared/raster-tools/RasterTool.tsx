"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { splitTiles, type Rect } from "./geometry";
import { alphaBounds, exportPng, loadSample, openRaster } from "./raster";

type ImageSource = {
  name: string;
  url: string;
  bitmap: ImageBitmap;
  bounds: Rect | null;
};

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";
const message = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Try again with a smaller image.";

function imageStem(name: string) {
  return name.replace(/\.[^.]+$/, "").slice(0, 80) || "image";
}

function NumberField({ label, value, min, max, update }: {
  label: string; value: number; min: number; max: number; update: (value: number) => void;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold">
      {label}
      <Input
        type="number" min={min} max={max} step={1} value={value}
        className={focus}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          if (Number.isInteger(next)) update(Math.max(min, Math.min(max, next)));
        }}
      />
    </label>
  );
}

export default function RasterTool({ mode }: { mode: "split" | "trim" }) {
  const trimming = mode === "trim";
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const operation = useRef(false);
  const active = useRef(false);
  const current = useRef<ImageSource | null>(null);
  const [image, setImage] = useState<ImageSource | null>(null);
  const [rows, setRows] = useState(2);
  const [columns, setColumns] = useState(2);
  const [padding, setPadding] = useState(0);
  const [tile, setTile] = useState(0);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      current.current?.bitmap.close();
      if (current.current) URL.revokeObjectURL(current.current.url);
      current.current = null;
    };
  }, []);

  async function run(label: string, work: () => Promise<string>) {
    if (operation.current) return;
    operation.current = true;
    setBusy(label);
    setStatus("");
    setError("");
    try {
      const result = await work();
      if (active.current) setStatus(result);
    } catch (failure) {
      if (active.current) setError(message(failure));
    } finally {
      operation.current = false;
      if (active.current) setBusy("");
    }
  }

  function replace(image: ImageSource | null) {
    const previous = current.current;
    current.current = image;
    setImage(image);
    previous?.bitmap.close();
    if (previous) URL.revokeObjectURL(previous.url);
    setRows(Math.min(2, image?.bitmap.height ?? 2));
    setColumns(Math.min(2, image?.bitmap.width ?? 2));
    setPadding(0);
    setTile(0);
  }

  async function importImage(file: File | (() => Promise<File>)) {
    await run("Opening image…", async () => {
      const source = typeof file === "function" ? await file() : file;
      const bitmap = await openRaster(source, trimming);
      try {
        if (!active.current) {
          bitmap.close();
          return "";
        }
        const bounds = trimming ? alphaBounds(bitmap) : null;
        replace({ bitmap, url: URL.createObjectURL(source), name: source.name, bounds });
        return "Image ready.";
      } catch (failure) {
        bitmap.close();
        throw failure;
      }
    });
  }

  const tiles = image && !trimming ? splitTiles(image.bitmap, rows, columns) : [];
  const selected = trimming ? image?.bounds : tiles[tile];
  const maxPadding = image?.bounds
    ? Math.min(64, Math.floor((4096 - Math.max(image.bounds.width, image.bounds.height)) / 2))
    : 64;

  function saveOne() {
    if (!image || !selected) return;
    void run("Preparing PNG…", async () => {
      const blob = await exportPng(image.bitmap, selected, trimming ? padding : 0);
      if (!active.current) return "";
      const suffix = trimming ? "trimmed" : tiles[tile].label;
      downloadBlobFile({ blob, filename: `${imageStem(image.name)}-${suffix}.png` });
      return "PNG download started.";
    });
  }

  function saveZip() {
    if (!image) return;
    void run("Preparing ZIP…", async () => {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (const rect of tiles) {
        if (!active.current) return "";
        const blob = await exportPng(image.bitmap, rect);
        zip.file(`${imageStem(image.name)}-${rect.label}.png`, blob);
      }
      if (!active.current) return "";
      const blob = await zip.generateAsync({ type: "blob" });
      if (active.current) downloadBlobFile({ blob, filename: `${imageStem(image.name)}-tiles.zip` });
      return "ZIP download started.";
    });
  }

  return (
    <Card padding="sm" className="grid gap-5 sm:p-6" onPaste={(event) => {
      const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/"));
      if (file) {
        event.preventDefault();
        void importImage(file);
      }
    }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      const file = event.dataTransfer.files[0];
      if (file) void importImage(file);
    }}>
      <div className="grid gap-3">
        <input ref={fileInput} type="file" hidden accept={trimming ? "image/png,.png" : "image/png,image/jpeg,.png,.jpg,.jpeg"}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void importImage(file);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button ref={chooseButton} type="button" className={focus} disabled={!!busy} leftIcon={<Upload className="size-4" aria-hidden />}
            onClick={() => fileInput.current?.click()}>
            {image ? "Replace image" : "Choose image"}
          </Button>
          <Button type="button" className={focus} variant="secondary" disabled={!!busy} onClick={() => {
            if (!operation.current) void importImage(loadSample);
          }}>Try an example</Button>
          {image && <Button type="button" className={focus} variant="ghost" disabled={!!busy} onClick={() => {
            replace(null);
            chooseButton.current?.focus();
            setStatus("Image cleared.");
            setError("");
          }}>Clear</Button>}
        </div>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Drop a {trimming ? "static PNG" : "static PNG or JPEG"} here, or focus Choose image and paste from your clipboard. Your image stays on this device.
        </p>
        {error && <p role="alert" className="text-sm text-[var(--color-danger-text)]">{error}</p>}
        <p role="status" className={busy || status ? "text-sm text-[var(--color-text-secondary)]" : "sr-only"}>{busy || status}</p>
      </div>
      {image && (
        <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(14rem,20rem)]">
          <figure className="grid min-w-0 content-start gap-2">
            <div className="flex min-w-0 justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] p-2">
              <div className="relative max-w-full overflow-hidden bg-[repeating-conic-gradient(#d4d4d8_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]">
                {/* A short-lived object URL keeps the original image local. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={trimming ? "Original image with crop outline" : "Original image with tile grid"} className="block h-auto max-h-[58vh] w-auto max-w-full" />
                {trimming ? selected && <div aria-hidden className="pointer-events-none absolute border-2 border-white outline outline-1 outline-black" style={rectStyle(selected, image.bitmap)} /> : (
                  <div aria-hidden className="pointer-events-none absolute inset-0">
                    {tiles.map((rect, index) => <div key={rect.label} style={rectStyle(rect, image.bitmap)}
                      className={index === tile ? "absolute z-10 border-2 border-white outline outline-1 -outline-offset-2 outline-black" : "absolute border border-dashed border-white outline outline-1 -outline-offset-1 outline-black/70"} />)}
                  </div>
                )}
              </div>
            </div>
            <figcaption className="break-all text-sm text-[var(--color-text-secondary)]">
              {image.name} · {image.bitmap.width} × {image.bitmap.height} px
            </figcaption>
          </figure>
          <fieldset disabled={!!busy} className="grid min-w-0 content-start gap-4">
            <legend className="mb-2 text-base font-bold">{trimming ? "Crop settings" : "Grid settings"}</legend>
            {trimming ? (
              selected ? <>
                <NumberField label="Transparent padding (px per side)" value={padding} min={0} max={maxPadding} update={setPadding} />
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Output {selected.width + padding * 2} × {selected.height + padding * 2} px. The outline marks the kept pixels before padding.
                </p>
              </> : <p className="text-sm text-[var(--color-text-secondary)]">This image is fully transparent. There are no visible pixels to crop.</p>
            ) : <>
              <div className="grid grid-cols-2 gap-2">
                <NumberField label="Rows" value={rows} min={1} max={Math.min(10, image.bitmap.height)} update={(value) => { setRows(value); setTile(0); }} />
                <NumberField label="Columns" value={columns} min={1} max={Math.min(10, image.bitmap.width)} update={(value) => { setColumns(value); setTile(0); }} />
              </div>
              <label className="grid gap-1.5 text-sm font-semibold">
                Tile to download
                <select className={`min-h-11 min-w-0 rounded border border-[var(--color-border-default)] bg-[var(--color-control-bg)] px-2 ${focus}`}
                  value={tile} onChange={(event) => setTile(Number(event.currentTarget.value))}>
                  {tiles.map((rect, index) => <option key={rect.label} value={index}>{rect.label} · {rect.width} × {rect.height} px</option>)}
                </select>
              </label>
            </>}
            {selected && <Button type="button" className={focus} variant={trimming ? "primary" : "secondary"} leftIcon={<Download className="size-4" aria-hidden />} onClick={saveOne}>
              {trimming ? "Download PNG" : "Download selected tile"}
            </Button>}
            {!trimming && <Button type="button" className={focus} onClick={saveZip}>Download all as ZIP</Button>}
          </fieldset>
        </div>
      )}
    </Card>
  );
}

function rectStyle(rect: Rect, image: { width: number; height: number }) {
  return {
    left: `${rect.x / image.width * 100}%`,
    top: `${rect.y / image.height * 100}%`,
    width: `${rect.width / image.width * 100}%`,
    height: `${rect.height / image.height * 100}%`,
  };
}
