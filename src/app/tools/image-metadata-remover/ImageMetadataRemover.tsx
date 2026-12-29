"use client";

import { useRef, useState } from "react";
import { Button, Card } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { parseMetadata, stripMetadata, type ImageContainer, type MetadataReport } from "./metadata";

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";
const accept = "image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif";
const limits = { files: 10, perFile: 20 * 1024 * 1024, combined: 50 * 1024 * 1024 };
const formats: Record<ImageContainer, { extension: string; mime: string }> = {
  jpeg: { extension: "jpg", mime: "image/jpeg" },
  png: { extension: "png", mime: "image/png" },
  webp: { extension: "webp", mime: "image/webp" },
  gif: { extension: "gif", mime: "image/gif" },
};
type Entry = {
  file: File;
  report?: MetadataReport;
  error?: string;
  output?: { blob: Blob; name: string; removed: string[] };
};

async function sampleFile() {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 54;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create the example image.");
  context.fillStyle = "#2563eb";
  context.fillRect(0, 0, 96, 54);
  context.fillStyle = "#fbbf24";
  context.fillRect(20, 15, 55, 24);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((file) => file ? resolve(file) : reject(new Error("Could not create the example image.")), "image/jpeg"));
  const image = new Uint8Array(await blob.arrayBuffer());
  const text = new TextEncoder().encode("Sample comment for the Darma metadata tool.");
  const marker = Uint8Array.of(255, 254, 0, text.length + 2);
  return new File([image.subarray(0, 2), marker, text, image.subarray(2)], "example.jpg", { type: "image/jpeg" });
}

function fileName(file: File, format: ImageContainer, index: number) {
  const stem = file.name.replace(/\.[^.]+$/, "").replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, "-").slice(0, 110);
  return `${String(index + 1).padStart(2, "0")}-${stem || "image"}-cleaned.${formats[format].extension}`;
}

export default function ImageMetadataRemover() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [keepColor, setKeepColor] = useState(true);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const open = useRef<HTMLButtonElement>(null);
  const working = useRef(false);
  const completed = entries.filter((entry) => entry.output).length;

  async function run(label: string, operation: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(label);
    setStatus("");
    setError("");
    try {
      await operation();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not process the selected images.");
    } finally {
      working.current = false;
      setBusy("");
    }
  }

  async function load(files: File[]) {
    if (!files.length) return;
    if (files.length > limits.files || files.reduce((size, file) => size + file.size, 0) > limits.combined) {
      throw new Error("Choose up to 10 images and 50 MB combined.");
    }
    const next: Entry[] = [];
    for (const file of files) {
      if (file.size > limits.perFile) {
        next.push({ file, error: "This image exceeds 20 MB." });
        continue;
      }
      try {
        const report = parseMetadata(new Uint8Array(await file.arrayBuffer()));
        if (!report.format) throw new Error("Choose a JPEG, PNG, WebP or GIF image.");
        next.push({ file, report });
      } catch (failure) {
        next.push({ file, error: failure instanceof Error ? failure.message : "Metadata could not be inspected." });
      }
    }
    setEntries(next);
  }

  async function clean() {
    const next: Entry[] = [];
    for (const [index, entry] of entries.entries()) {
      if (!entry.report) { next.push(entry); continue; }
      try {
        const result = stripMetadata(new Uint8Array(await entry.file.arrayBuffer()), { keepColourProfile: keepColor });
        if (!result) throw new Error("The image could not be cleaned.");
        const blob = new Blob([result.data], { type: formats[result.format].mime });
        next.push({ file: entry.file, report: entry.report, output: { blob, name: fileName(entry.file, result.format, index), removed: result.removed } });
      } catch (failure) {
        next.push({ file: entry.file, report: entry.report, error: failure instanceof Error ? failure.message : "Could not clean this image." });
      }
    }
    setEntries(next);
    const count = next.filter((entry) => entry.output).length;
    setStatus(`${count} of ${next.length} images ready to download.`);
  }

  async function saveAll() {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const { output } of entries) {
      if (output) zip.file(output.name, output.blob);
    }
    downloadBlobFile({ blob: await zip.generateAsync({ type: "blob" }), filename: "cleaned-images.zip" });
    setStatus("Download ready.");
  }

  return (
    <Card className="grid min-w-0 gap-5" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      void run("Inspecting images…", () => load(Array.from(event.dataTransfer.files)));
    }}>
      <div className="flex flex-wrap gap-2">
        <input type="file" accept={accept} multiple ref={picker} hidden onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          void run("Inspecting images…", () => load(files));
        }} />
        <Button ref={open} className={focus} disabled={Boolean(busy)} onClick={() => picker.current?.click()}>Choose images</Button>
        <Button variant="secondary" className={focus} disabled={Boolean(busy)} onClick={() => void run("Inspecting example…", async () => load([await sampleFile()]))}>Try an example</Button>
        <Button variant="ghost" className={focus} disabled={Boolean(busy) || !entries.length} onClick={() => { setEntries([]); setStatus(""); setError(""); setKeepColor(true); open.current?.focus(); }}>Clear images</Button>
      </div>
      <p className="text-sm text-[var(--color-text-secondary)]">Choose or drop JPEG, PNG, WebP or GIF files. Files are processed on this device.</p>
      {entries.length > 0 && <>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className={focus} checked={keepColor} disabled={Boolean(busy)} onChange={(event) => {
            setKeepColor(event.target.checked);
            setEntries(entries.map((entry) => ({ ...entry, output: undefined })));
            setStatus("");
          }} /> Keep ICC color profiles in JPEG, PNG and WebP
        </label>
        <div className="flex flex-wrap gap-2">
          <Button className={focus} disabled={Boolean(busy) || !entries.some((item) => item.report)} onClick={() => void run("Cleaning images…", clean)}>Remove metadata</Button>
          {completed > 1 && <Button variant="secondary" className={focus} disabled={Boolean(busy)} onClick={() => void run("Preparing ZIP…", saveAll)}>Download cleaned images as ZIP</Button>}
        </div>
        <ul className="grid min-w-0 gap-3">
          {entries.map(({ file, report, output, error }, index) => (
            <li className="grid min-w-0 gap-2 rounded border border-[var(--color-border-default)] p-3" key={`${index}-${file.name}`}>
              <h2 className="break-all font-semibold">{file.name}</h2>
              {report && <>
                <p className="text-sm text-[var(--color-text-secondary)]">{report.format?.toUpperCase()} · {file.size.toLocaleString("en-US")} bytes{report.orientation && report.orientation !== 1 ? ` · orientation ${report.orientation}` : ""}</p>
                <details open={entries.length === 1}>
                  <summary className={`cursor-pointer py-1 text-sm font-semibold ${focus}`}>Metadata before removal</summary>
                  {report.entries.length ? <dl className="grid gap-1 text-sm">
                    {report.entries.slice(0, 30).map((field, i) => (
                      <div className="grid min-w-0 gap-0.5 sm:grid-cols-[minmax(8rem,1fr)_2fr]" key={i}>
                        <dt className="break-words font-semibold">{field.label}</dt>
                        <dd className="break-all text-[var(--color-text-secondary)]">{field.detail}</dd>
                      </div>
                    ))}
                  </dl> : <p className="text-sm">No supported metadata fields were detected.</p>}
                  {report.entries.length > 30 && <p className="mt-1 text-sm">Showing the first 30 detected fields.</p>}
                  {report.c2pa && <p className="mt-1 text-sm">Possible Content Credentials markers detected. Removing application data can affect these credentials.</p>}
                </details>
              </>}
              {error && <p role="alert" className="break-words text-sm text-[var(--color-danger-text)]">{error}</p>}
              {output && <>
                <p className="break-words text-sm"><strong>Removed:</strong> {output.removed.length ? output.removed.join(", ") : "No supported data found"}.{report?.orientation && report.orientation !== 1 ? " Kept the orientation tag." : ""}</p>
                <div><Button variant="secondary" className={focus} disabled={Boolean(busy)} onClick={() => downloadBlobFile({ blob: output.blob, filename: output.name })}>Download cleaned image {index + 1}</Button></div>
              </>}
            </li>
          ))}
        </ul>
      </>}
      {error && <p role="alert" className="break-words text-sm text-[var(--color-danger-text)]">{error}</p>}
      <p role="status" className={busy || status ? "text-sm" : "sr-only"}>{busy || status}</p>
    </Card>
  );
}
