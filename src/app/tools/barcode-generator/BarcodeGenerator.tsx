"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Input, Select, Textarea } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { checkColors, formats, parseBarcodeLines, type BarcodeFormat } from "./barcode";
import type { BarcodeSettings, renderBarcode } from "./renderBarcode";

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";
const defaults: BarcodeSettings = { format: "code128", scale: 3, height: 16, showText: true, bar: "#000000", background: "#ffffff" };
type Preview = { key: string; symbol?: ReturnType<typeof renderBarcode>; error?: string };

export default function BarcodeGenerator() {
  const [options, setOptions] = useState(defaults);
  const [input, setInput] = useState(formats.code128.sample as string);
  const [batch, setBatch] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [exportError, setExportError] = useState("");
  const working = useRef(false);
  const result = useMemo(() => {
    try {
      const values = parseBarcodeLines(input, options.format, batch);
      if (values.length) checkColors(options.bar, options.background);
      return { values, error: "" };
    } catch (failure) {
      return { values: [], error: failure instanceof Error ? failure.message : "Invalid barcode value." };
    }
  }, [input, options.format, batch, options.bar, options.background]);
  const value = result.values[0];
  const previewKey = JSON.stringify([value, options]);
  const active = preview?.key === previewKey ? preview : null;

  useEffect(() => {
    if (!value) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      try {
        const { renderBarcode } = await import("./renderBarcode");
        const symbol = renderBarcode(value, options);
        if (current) setPreview({ key: previewKey, symbol });
      } catch {
        if (current) setPreview({ key: previewKey, error: "Could not render this barcode." });
      }
    }, 120);
    return () => { current = false; window.clearTimeout(timer); };
  }, [value, options, previewKey]);

  function change(next: Partial<BarcodeSettings>) {
    setOptions((previous) => ({ ...previous, ...next }));
    setStatus("");
    setExportError("");
  }

  async function save(format: "svg" | "png") {
    if (!active?.symbol || working.current) return;
    working.current = true;
    setBusy(true);
    setExportError("");
    setStatus("");
    try {
      const { renderBarcode, barcodePng } = await import("./renderBarcode");
      const toBlob = (symbol: ReturnType<typeof renderBarcode>) => format === "png" ? barcodePng(symbol) : new Blob([symbol.svg], { type: "image/svg+xml" });
      if (batch) {
        const { default: JSZip } = await import("jszip");
        const zip = new JSZip();
        for (const [index, text] of result.values.entries()) {
          const name = `barcode-${String(index + 1).padStart(2, "0")}.${format}`;
          zip.file(name, await toBlob(renderBarcode(text, options)));
        }
        downloadBlobFile({ blob: await zip.generateAsync({ type: "blob" }), filename: `barcodes-${format}.zip` });
      } else {
        downloadBlobFile({ blob: await toBlob(active.symbol), filename: `barcode.${format}` });
      }
      setStatus("Download ready.");
    } catch {
      setExportError("Could not export the selected format. Try a smaller scale or batch.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  return (
    <Card className="grid min-w-0 gap-5">
      <fieldset disabled={busy} className="grid min-w-0 gap-4">
        <legend className="mb-2 font-semibold">Barcode data</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-sm font-semibold">Barcode type
            <Select className={focus} value={options.format} onChange={(event) => change({ format: event.target.value as BarcodeFormat })}>
              {Object.entries(formats).map(([format, info]) => <option value={format} key={format}>{info.name}</option>)}
            </Select>
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input className={focus} type="checkbox" checked={batch} onChange={(event) => {
              const enabled = event.target.checked;
              setBatch(enabled);
              if (!enabled) setInput(input.split(/\r?\n/).find((line) => line.trim()) ?? "");
              setStatus(""); setExportError("");
            }} /> Batch mode
          </label>
        </div>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">{batch ? "Barcode values (one per line)" : "Barcode value"}
          {batch ? <Textarea className={`font-mono ${focus}`} rows={5} maxLength={3000} value={input} aria-invalid={Boolean(result.error)} onChange={(event) => { setInput(event.target.value); setStatus(""); setExportError(""); }} />
            : <Input className={`font-mono ${focus}`} autoComplete="off" spellCheck={false} maxLength={80} value={input} aria-invalid={Boolean(result.error)} onChange={(event) => { setInput(event.target.value); setStatus(""); setExportError(""); }} />}
        </label>
        {(options.format === "ean13" || options.format === "upca") && <p className="text-sm text-[var(--color-text-secondary)]">The final check digit is added if you enter only the payload digits.</p>}
        <div className="flex flex-wrap gap-2">
          <Button className={focus} variant="secondary" onClick={() => { setInput(formats[options.format].sample); setStatus(""); setExportError(""); }}>Try an example</Button>
          <Button className={focus} variant="ghost" onClick={() => { setOptions(defaults); setInput(""); setBatch(false); setStatus(""); setExportError(""); }}>Reset</Button>
        </div>
        <details>
          <summary className={`cursor-pointer py-1 text-sm font-semibold ${focus}`}>Appearance settings</summary>
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Module scale
              <Select className={focus} value={options.scale} onChange={(event) => change({ scale: Number(event.target.value) })}>
                {[2, 3, 4, 5].map((scale) => <option key={scale} value={scale}>{scale} px</option>)}
              </Select>
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Bar height setting
              <Select className={focus} value={options.height} onChange={(event) => change({ height: Number(event.target.value) })}>
                {[12, 16, 24, 32].map((height) => <option key={height} value={height}>{height}</option>)}
              </Select>
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Bar color
              <Input type="color" className={focus} value={options.bar} onChange={(event) => change({ bar: event.target.value })} />
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Background color
              <Input type="color" className={focus} value={options.background} onChange={(event) => change({ background: event.target.value })} />
            </label>
            <label className="col-span-2 flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className={focus} checked={options.showText} onChange={(event) => change({ showText: event.target.checked })} /> Show human-readable text
            </label>
          </div>
        </details>
      </fieldset>
      {(result.error || active?.error || exportError) && <p role="alert" className="break-words text-sm text-[var(--color-danger-text)]">{result.error || active?.error || exportError}</p>}
      {active?.symbol ? (
        <figure className="grid min-w-0 gap-2">
          <div className="flex min-w-0 justify-center rounded border border-[var(--color-border-default)] p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="h-auto max-h-[55vh] max-w-full object-contain" alt="Barcode preview" width={active.symbol.width} height={active.symbol.height} src={`data:image/svg+xml,${encodeURIComponent(active.symbol.svg)}`} />
          </div>
          <figcaption className="break-all text-sm text-[var(--color-text-secondary)]">{batch ? `First of ${result.values.length} · ` : ""}{value} · {active.symbol.width} × {active.symbol.height} px</figcaption>
        </figure>
      ) : value && !active?.error ? <p className="text-sm">Preparing preview…</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button className={focus} disabled={!active?.symbol || busy} onClick={() => void save("png")}>{batch ? "Download PNG ZIP" : "Download PNG"}</Button>
        <Button className={focus} variant="secondary" disabled={!active?.symbol || busy} onClick={() => void save("svg")}>{batch ? "Download SVG ZIP" : "Download SVG"}</Button>
      </div>
      <p role="status" className={busy || status ? "text-sm" : "sr-only"}>{busy ? "Preparing download…" : status}</p>
    </Card>
  );
}
