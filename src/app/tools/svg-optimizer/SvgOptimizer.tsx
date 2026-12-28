"use client";

import { useRef, useState } from "react";
import { Button, Card, Select, Textarea } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { MAX_SVG_BYTES } from "./staticSvg";
import type { optimizeSvg } from "./optimizeSvg";

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";
const sample = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <!-- Extra whitespace and precision to optimize. -->
  <defs>
    <linearGradient id="brand" x1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2563eb"/>
      <stop offset="1" stop-color="#0d9488"/>
    </linearGradient>
  </defs>
  <rect x="10.00000" y="10.00000" width="300.00000" height="160.00000" rx="24" fill="url(#brand)"/>
  <path d="M 73.00000 91.00000 L 131.00000 130.00000 L 246.00000 52.00000" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function svgImage(svg: string) {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export default function SvgOptimizer() {
  const [input, setInput] = useState("");
  const [precision, setPrecision] = useState(5);
  const [pretty, setPretty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof optimizeSvg> | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const inputFile = useRef<HTMLInputElement>(null);
  const working = useRef(false);

  function clearResult() {
    setResult(null);
    setStatus("");
    setError("");
  }

  function update(value: string) {
    setInput(value);
    clearResult();
  }

  async function open(file: File) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    clearResult();
    try {
      if (!/\.svg$/i.test(file.name)) throw new Error("Choose an .svg file.");
      if (file.size > MAX_SVG_BYTES) throw new Error("Use an SVG up to 512 KB.");
      setInput(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not open this SVG.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function optimize() {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    clearResult();
    try {
      const { optimizeSvg } = await import("./optimizeSvg");
      setResult(optimizeSvg(input, precision, pretty));
      setStatus("SVG optimized.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not optimize this SVG.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  const saved = result ? result.before - result.after : 0;

  return (
    <Card className="grid min-w-0 gap-5" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      const file = event.dataTransfer.files[0];
      if (file) void open(file);
    }}>
      <div className="flex flex-wrap gap-2">
        <input type="file" accept=".svg,image/svg+xml" ref={inputFile} hidden onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void open(file);
        }} />
        <Button variant="secondary" className={focus} disabled={busy} onClick={() => inputFile.current?.click()}>Open SVG</Button>
        <Button variant="secondary" className={focus} disabled={busy} onClick={() => update(sample)}>Try an example</Button>
        <Button variant="ghost" className={focus} disabled={busy} onClick={() => { update(""); setPrecision(5); setPretty(false); }}>Reset</Button>
      </div>
      <label className="grid min-w-0 gap-1 text-sm font-semibold">SVG input
        <Textarea className={`font-mono ${focus}`} rows={8} autoComplete="off" spellCheck={false} maxLength={MAX_SVG_BYTES} value={input} disabled={busy} onChange={(event) => update(event.target.value)} placeholder="Paste the contents of an SVG file." />
      </label>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Number precision
          <Select className={focus} value={precision} disabled={busy} onChange={(event) => { setPrecision(Number(event.target.value)); clearResult(); }}>
            <option value={5}>5 decimals</option><option value={3}>3 decimals</option><option value={2}>2 decimals</option>
          </Select>
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className={focus} checked={pretty} disabled={busy} onChange={(event) => { setPretty(event.target.checked); clearResult(); }} /> Readable formatting
        </label>
      </div>
      <div><Button className={focus} loading={busy} disabled={!input.trim()} onClick={() => void optimize()}>Optimize SVG</Button></div>
      {error && <p role="alert" className="break-words text-sm text-[var(--color-danger-text)]">{error}</p>}
      {result && (
        <section className="grid min-w-0 gap-4" aria-label="SVG result">
          <p className="text-sm">
            {result.before.toLocaleString("en-US")} → {result.after.toLocaleString("en-US")} bytes · {saved === 0 ? "Same size" : `${Math.abs(saved).toLocaleString("en-US")} bytes ${saved > 0 ? "smaller" : "larger"} (${Math.round(Math.abs(saved) / result.before * 100)}%)`}
          </p>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            {[["Original preview", result.original], ["Optimized preview", result.optimized]].map(([label, svg]) => (
              <figure className="grid min-w-0 gap-2" key={label}>
                <figcaption className="text-sm font-semibold">{label}</figcaption>
                <div className="flex min-h-28 min-w-0 items-center justify-center rounded border border-[var(--color-border-default)] bg-[repeating-conic-gradient(#d4d4d8_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={svgImage(svg)} alt={label} className="block max-h-[45vh] max-w-full object-contain" />
                </div>
              </figure>
            ))}
          </div>
          <label className="grid min-w-0 gap-1 text-sm font-semibold">Optimized SVG code
            <Textarea className={`font-mono ${focus}`} rows={6} value={result.optimized} readOnly />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button className={focus} onClick={() => downloadBlobFile({ blob: new Blob([result.optimized], { type: "image/svg+xml;charset=utf-8" }), filename: "optimized.svg" })}>Download SVG</Button>
            <Button variant="secondary" className={focus} onClick={async () => setStatus(await copyTextToClipboard(result.optimized) ? "SVG copied." : "Copy was blocked. Select and copy the output.")}>Copy SVG</Button>
          </div>
        </section>
      )}
      <p role="status" className={status ? "text-sm" : "sr-only"}>{status}</p>
    </Card>
  );
}
