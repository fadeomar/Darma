"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button, InlineError, Select } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { baseName } from "@/features/pdf/output";
import { isAbort, PDF_MAX_BYTES, pdfErrorMessage } from "@/features/pdf/pdfFile";
import { count, FileEntry, formatBytes, Labelled, labelText, panel, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { cn } from "@/lib/cn";
import { ImageError, imagesToPdf, type ImagePageOptions } from "./engine";

const MAX_IMAGES = 100;
type Item = { id: string; file: File; url: string };

export default function ImagesToPdf() {
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const job = useRef<AbortController | null>(null);
  const current = useRef<Item[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [options, setOptions] = useState<ImagePageOptions>({ page: "a4", margin: 28 });
  const [work, setWork] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<{ blob: Blob; pages: number; name: string } | null>(null);

  useEffect(() => { current.current = items; });
  useEffect(() => () => {
    job.current?.abort();
    for (const { url } of current.current) URL.revokeObjectURL(url);
  }, []);
  useEffect(() => { if (result) heading.current?.focus(); }, [result]);

  function change(next: Item[]) {
    setItems(next);
    setResult(null);
  }

  function add(files: File[]) {
    let bytes = items.reduce((sum, { file }) => sum + file.size, 0);
    const added: Item[] = [];
    const refused = { type: 0, limit: 0 };
    for (const file of files) {
      if (!file.type.startsWith("image/")) refused.type += 1;
      else if (items.length + added.length >= MAX_IMAGES || bytes + file.size > PDF_MAX_BYTES) refused.limit += 1;
      else {
        bytes += file.size;
        added.push({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
      }
    }
    if (added.length) {
      change([...items, ...added]);
      // Fetched now, so the tool still works if the connection drops.
      void import("pdf-lib").catch(() => {});
    }
    setStatus(added.length ? `Added ${count(added.length, "image")}.` : "");
    setError([
      refused.type ? `${count(refused.type, "file")} left out, because only images can be added.` : "",
      refused.limit ? `${count(refused.limit, "image")} left out. The limit is ${MAX_IMAGES} images and 50 MB.` : "",
    ].filter(Boolean).join(" "));
  }

  function move(index: number, offset: number) {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + offset, 0, item);
    change(next);
    setStatus(`Moved to position ${index + offset + 1} of ${items.length}.`);
  }

  function remove(index: number) {
    URL.revokeObjectURL(items[index].url);
    change(items.filter((_, at) => at !== index));
    setStatus(`Removed. ${count(items.length - 1, "image")} left.`);
  }

  async function start() {
    setError("");
    setResult(null);
    const controller = job.current = new AbortController();
    setWork({ done: 0, total: items.length });
    try {
      const blob = await imagesToPdf(items.map(({ file }) => file), options, controller.signal, (done, total) => setWork({ done, total }));
      if (!controller.signal.aborted) setResult({ blob, pages: items.length, name: `${items.length === 1 ? baseName(items[0].file.name) : "images"}.pdf` });
    } catch (problem) {
      if (problem instanceof ImageError) setError(`Your browser cannot open image ${items.findIndex(({ file }) => file === problem.file) + 1}. Remove it, or save it as JPG or PNG first.`);
      else if (!isAbort(problem)) setError(pdfErrorMessage(problem));
    }
    if (job.current === controller) setWork(null);
  }

  const drop = useFileDrop(!work, add, "image/");
  return (
    <div className="space-y-4">
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) add(files); }} />
      <p role="status" className="sr-only">{status}</p>
      {!items.length ? (
        <FileEntry drop={drop} opening={false} title="Choose your images" dropTitle="Drop to add images" rejectedTitle="Only images can be added" button="Choose images" limits={`JPG, PNG and other images your browser can open. Up to ${MAX_IMAGES} images and 50 MB.`} privacy="Your images stay on your device." onChoose={() => input.current?.click()} onCancel={() => {}} />
      ) : null}
      <InlineError>{error}</InlineError>
      {items.length ? (
        <form aria-label="Images and settings" className={cn(panel, "space-y-5")} onSubmit={(event) => { event.preventDefault(); if (!work) void start(); }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--color-text-primary)]">{count(items.length, "image")}</h2>
              <p className={secondaryText}>Each image becomes a page, in this order.</p>
            </div>
            <Button variant="secondary" disabled={Boolean(work)} onClick={() => input.current?.click()}>Add more images</Button>
          </div>
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(({ id, file, url }, index) => (
              <li key={id} className="flex min-w-0 items-center gap-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- the person's own file, shown from their device */}
                <img src={url} alt="" loading="lazy" className="size-16 shrink-0 rounded bg-[var(--color-surface-subtle)] object-contain" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]" title={file.name}>{index + 1}. <bdi>{file.name}</bdi></p>
                  <p className="text-xs text-[var(--color-text-secondary)]">{formatBytes(file.size)}</p>
                  <div className="mt-1 flex gap-1">
                    <Button size="icon" variant="outline" aria-label={`Move image ${index + 1} earlier`} disabled={Boolean(work) || index === 0} onClick={() => move(index, -1)}><ArrowUp aria-hidden className="size-4" /></Button>
                    <Button size="icon" variant="outline" aria-label={`Move image ${index + 1} later`} disabled={Boolean(work) || index === items.length - 1} onClick={() => move(index, 1)}><ArrowDown aria-hidden className="size-4" /></Button>
                    <Button size="icon" variant="outline" aria-label={`Remove image ${index + 1}`} disabled={Boolean(work)} onClick={() => remove(index)}><Trash2 aria-hidden className="size-4" /></Button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <div className={settingsGrid}>
            <Labelled id="image-page" label="Page size">
              <Select id="image-page" value={options.page} disabled={Boolean(work)} onChange={(event) => { setOptions({ ...options, page: event.target.value as ImagePageOptions["page"] }); setResult(null); }}>
                <option value="a4">A4</option><option value="letter">US Letter</option><option value="fit">Same shape as each image</option>
              </Select>
            </Labelled>
            <Labelled id="image-margin" label="Margin">
              <Select id="image-margin" value={options.margin} disabled={Boolean(work)} onChange={(event) => { setOptions({ ...options, margin: Number(event.target.value) }); setResult(null); }}>
                <option value={0}>None</option><option value={28}>Small</option><option value={57}>Large</option>
              </Select>
            </Labelled>
          </div>
          {work ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1 basis-56 space-y-1.5">
                <p id="image-progress" className={labelText}>Adding images: {work.done} of {work.total}</p>
                <progress aria-labelledby="image-progress" value={work.done} max={work.total} className="block h-2.5 w-full accent-[var(--color-primary)]" />
              </div>
              <Button variant="secondary" onClick={() => { job.current?.abort(); setWork(null); setStatus("Cancelled."); }}>Cancel</Button>
            </div>
          ) : <Button type="submit" size="lg" variant={result ? "secondary" : "primary"}>{result ? "Make PDF again" : "Make PDF"}</Button>}
        </form>
      ) : null}
      {result ? (
        <section aria-labelledby="image-pdf-result" className={cn(panel, "flex flex-wrap items-center justify-between gap-3")}>
          <div>
            <h2 id="image-pdf-result" ref={heading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text-primary)] outline-none">Your PDF is ready</h2>
            <p className={secondaryText}>{count(result.pages, "page")}, {formatBytes(result.blob.size)}. Photo locations and other hidden details are not included.</p>
          </div>
          <Button size="lg" onClick={() => downloadBlobFile({ blob: result.blob, filename: result.name })}>Download</Button>
        </section>
      ) : null}
    </div>
  );
}
