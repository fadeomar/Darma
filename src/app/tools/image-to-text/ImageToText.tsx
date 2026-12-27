"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw, Trash2 } from "lucide-react";
import { Button, InlineError } from "@/components/ui";
import { baseName } from "@/features/pdf/output";
import { createRecogniser, type OcrLanguage } from "@/features/pdf/ocr";
import { isAbort, PDF_MAX_BYTES, PdfError, pdfErrorMessage } from "@/features/pdf/pdfFile";
import { releaseCanvas } from "@/features/pdf/renderPage";
import { EditedText, type TextPart } from "@/features/pdf/ui/EditedText";
import { OcrLanguageField } from "@/features/pdf/ui/OcrLanguageField";
import { Check, count, FileEntry, formatBytes, labelText, panel, secondaryText } from "@/features/pdf/ui/parts";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { cn } from "@/lib/cn";

const MAX_IMAGES = 20;
/** Larger photos are made smaller. Small ones are enlarged, because tiny letters read badly. */
const LONGEST = 3000;
type Item = { id: string; file: File; url: string; turn: number };

/** Draws the image upright and, if asked, in clearer black and white. */
async function prepareImage({ url, turn }: Item, clearer: boolean) {
  const image = new Image();
  image.src = url;
  await image.decode();
  if (!image.naturalWidth) throw new Error("empty");
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = longest > LONGEST ? LONGEST / longest : longest < 1000 ? 2 : 1;
  const [width, height] = [Math.round(image.naturalWidth * scale), Math.round(image.naturalHeight * scale)];
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = turn % 180 ? [height, width] : [width, height];
  const context = canvas.getContext("2d");
  if (!context) throw new PdfError("out-of-memory");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(turn * Math.PI / 180);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  if (clearer) {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = pixels;
    const counts = new Uint32Array(256);
    for (let at = 0; at < data.length; at += 4) counts[data[at] = Math.round(data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11)] += 1;
    // Stretches the greys so paper is white and ink is black, ignoring the last few per cent at each end.
    const edge = data.length / 4 * 0.02;
    let [low, high] = [0, 255];
    for (let sum = 0; low < 255 && (sum += counts[low]) < edge;) low += 1;
    for (let sum = 0; high > 0 && (sum += counts[high]) < edge;) high -= 1;
    const spread = Math.max(1, high - low);
    for (let at = 0; at < data.length; at += 4) data[at] = data[at + 1] = data[at + 2] = Math.max(0, Math.min(255, (data[at] - low) / spread * 255));
    context.putImageData(pixels, 0, 0);
  }
  return canvas;
}

export default function ImageToText() {
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const job = useRef<AbortController | null>(null);
  const current = useRef<Item[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [language, setLanguage] = useState<OcrLanguage>("eng");
  const [clearer, setClearer] = useState(false);
  const [work, setWork] = useState<{ done: number; loading: boolean } | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<{ id: string; parts: TextPart[]; failed: number } | null>(null);

  useEffect(() => { current.current = items; });
  useEffect(() => () => {
    job.current?.abort();
    for (const { url } of current.current) URL.revokeObjectURL(url);
  }, []);
  useEffect(() => { if (result) heading.current?.focus(); }, [result]);

  function add(files: File[]) {
    let bytes = items.reduce((sum, { file }) => sum + file.size, 0);
    const added: Item[] = [];
    let refused = 0;
    for (const file of files) {
      if (!file.type.startsWith("image/") || items.length + added.length >= MAX_IMAGES || bytes + file.size > PDF_MAX_BYTES) { refused += 1; continue; }
      bytes += file.size;
      added.push({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), turn: 0 });
    }
    if (added.length) { setItems([...items, ...added]); setResult(null); }
    setStatus(added.length ? `Added ${count(added.length, "image")}.` : "");
    setError(refused ? `${count(refused, "file")} left out. Only images can be added, up to ${MAX_IMAGES} images and 50 MB.` : "");
  }

  async function start() {
    setError(""); setResult(null);
    const controller = job.current = new AbortController();
    setWork({ done: 0, loading: true });
    setStatus("Working.");
    let recogniser: Awaited<ReturnType<typeof createRecogniser>> | undefined;
    try {
      recogniser = await createRecogniser(language, controller.signal);
      const parts: TextPart[] = [];
      let failed = 0;
      for (const [index, item] of items.entries()) {
        controller.signal.throwIfAborted();
        setWork({ done: index, loading: false });
        const part = { id: item.id, title: items.length > 1 ? `Image ${index + 1}` : "Text" };
        try {
          const canvas = await prepareImage(item, clearer);
          const { text, confidence } = await recogniser.read(canvas);
          releaseCanvas(canvas);
          parts.push({ ...part, text, note: !text ? "We found no text in this image." : confidence < 60 ? "This image was hard to read. Check the text carefully." : undefined });
        } catch (problem) {
          if (isAbort(problem) || controller.signal.aborted) throw problem;
          failed += 1;
          parts.push({ ...part, text: "", note: "Your browser could not open or read this image. Try saving it as JPG or PNG." });
        }
      }
      setResult({ id: crypto.randomUUID(), parts, failed });
      setStatus("");
    } catch (problem) {
      if (!isAbort(problem) && !controller.signal.aborted) { setError(pdfErrorMessage(problem)); setStatus(""); }
    } finally { recogniser?.close(); }
    if (job.current === controller) setWork(null);
  }

  const drop = useFileDrop(!work, add, "image/");
  const found = result?.parts.some((part) => part.text);
  return (
    <div className="space-y-4">
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) add(files); }} />
      <p role="status" className="sr-only">{status}</p>
      {!items.length ? <FileEntry drop={drop} opening={false} title="Choose your images" dropTitle="Drop to add images" rejectedTitle="Only images can be added" button="Choose images" limits={`JPG, PNG and other images your browser can open. Up to ${MAX_IMAGES} images and 50 MB.`} privacy="Your images stay on your device." onChoose={() => input.current?.click()} onCancel={() => {}} /> : null}
      <InlineError>{error}</InlineError>
      {items.length ? (
        <form aria-label="Images and settings" className={cn(panel, "space-y-5")} onSubmit={(event) => { event.preventDefault(); if (!work) void start(); }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-text-primary)]">{count(items.length, "image")}</h2>
            <Button variant="secondary" disabled={Boolean(work)} onClick={() => input.current?.click()}>Add more images</Button>
          </div>
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, index) => (
              <li key={item.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- the person's own file, shown from their device */}
                <img src={item.url} alt="" className="size-20 shrink-0 rounded object-contain" style={{ transform: `rotate(${item.turn}deg)` }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]" title={item.file.name}>{index + 1}. <bdi>{item.file.name}</bdi></p>
                  <p className="text-xs text-[var(--color-text-secondary)]">{formatBytes(item.file.size)}</p>
                  <div className="mt-1 flex gap-1">
                    <Button size="icon" variant="outline" aria-label={`Turn image ${index + 1} right`} disabled={Boolean(work)} onClick={() => { setItems(items.map((other) => other.id === item.id ? { ...other, turn: (other.turn + 90) % 360 } : other)); setResult(null); setStatus(`Image ${index + 1} turned to ${(item.turn + 90) % 360} degrees.`); }}><RotateCw aria-hidden className="size-4" /></Button>
                    <Button size="icon" variant="outline" aria-label={`Remove image ${index + 1}`} disabled={Boolean(work)} onClick={() => { URL.revokeObjectURL(item.url); setItems(items.filter((other) => other.id !== item.id)); setResult(null); }}><Trash2 aria-hidden className="size-4" /></Button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <div className="max-w-lg space-y-3">
            <OcrLanguageField value={language} disabled={Boolean(work)} onChange={(value) => { setLanguage(value); setResult(null); }} />
            <Check checked={clearer} onChange={(value) => { setClearer(value); setResult(null); }}>Make faint text darker first</Check>
            <p className={secondaryText}>Turn sideways images so the text is upright. Clear, printed text works best. Handwriting usually does not work.</p>
          </div>
          {work ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1 basis-56 space-y-1.5">
                <p id="ocr-progress" className={labelText}>{work.loading ? "Loading the reading software" : `Reading image ${work.done + 1} of ${items.length}`}</p>
                <progress aria-labelledby="ocr-progress" {...(work.loading ? {} : { value: work.done, max: items.length })} className="block h-2.5 w-full accent-[var(--color-primary)]" />
              </div>
              <Button variant="secondary" onClick={() => { job.current?.abort(); setWork(null); setStatus("Cancelled."); }}>Cancel</Button>
            </div>
          ) : <Button type="submit" size="lg" variant={result ? "secondary" : "primary"}>{result ? "Read the text again" : "Read the text"}</Button>}
        </form>
      ) : null}
      {result ? (
        <section aria-labelledby="image-text-result" className={cn(panel, "space-y-4")}>
          <div>
            <h2 id="image-text-result" ref={heading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text-primary)] outline-none">{found ? "Your text is ready" : "We found no text"}</h2>
            <p className={secondaryText}>{found ? "Check names and numbers: some letters may be wrong. You can correct the text here." : "Check that the image is upright, sharp and in the language you chose."}</p>
          </div>
          <EditedText key={result.id} fileName={`${items.length === 1 ? baseName(items[0].file.name) : "images"}.txt`} marked={result.parts.length > 1} parts={result.parts} />
        </section>
      ) : null}
    </div>
  );
}
