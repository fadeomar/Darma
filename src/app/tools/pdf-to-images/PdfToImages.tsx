"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileArchive, FileText } from "lucide-react";
import { Button, InlineError, Input, Select } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { parsePageRange } from "@/features/pdf/pageRange";
import { isAbort, openPdfFile, pdfErrorMessage, type OpenPdf } from "@/features/pdf/pdfFile";
import { imageSize } from "@/features/pdf/renderPage";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { cn } from "@/lib/cn";
import { baseName, zipFiles } from "@/features/pdf/output";
import { Choice, count, FileEntry, formatBytes, labelText, panel, secondaryText } from "@/features/pdf/ui/parts";
import { convertPdfToImages, type ImageFormat, type PageImage } from "./convertPages";

const RESOLUTIONS = [
  { dpi: 96, label: "Screen (96 dpi)" },
  { dpi: 150, label: "Standard (150 dpi)" },
  { dpi: 300, label: "Print (300 dpi)" },
];
const QUALITIES = [
  { value: 0.7, label: "Smaller files" },
  { value: 0.85, label: "Balanced" },
  { value: 0.95, label: "Best quality" },
];
type Source = { file: File; pageCount: number; firstPage: { width: number; height: number } };
type Result = { images: Array<PageImage & { url: string }>; summary: string; base: string };

export default function PdfToImages() {
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const convertButton = useRef<HTMLButtonElement>(null);
  const job = useRef<AbortController | null>(null);
  // Empty after a cancelled conversion, because cancelling ends the PDF worker.
  const opened = useRef<OpenPdf | null>(null);
  const urls = useRef<string[]>([]);

  const [source, setSource] = useState<Source | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [work, setWork] = useState<{ kind: "opening" } | { kind: "converting"; done: number; total: number } | null>(null);
  const [zipping, setZipping] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [focus, setFocus] = useState<"heading" | "convert" | null>(null);

  const [format, setFormat] = useState<ImageFormat>("jpg");
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(0.85);
  const [webp, setWebp] = useState(false);
  // Some browsers can show WebP but not write it, so the choice appears only where it works.
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    canvas.toBlob((blob) => setWebp(blob?.type === "image/webp"), "image/webp");
  }, []);
  const [allPages, setAllPages] = useState(true);
  const [range, setRange] = useState("");
  const [rangeError, setRangeError] = useState("");

  function releaseResult() {
    for (const url of urls.current) URL.revokeObjectURL(url);
    urls.current = [];
  }

  function closePdf() {
    opened.current?.close();
    opened.current = null;
  }

  useEffect(() => () => {
    job.current?.abort();
    opened.current?.close();
    for (const url of urls.current) URL.revokeObjectURL(url);
    urls.current = [];
  }, []);

  // Runs once the new state is on the page, so there is something to focus.
  useEffect(() => {
    if (!focus) return;
    (focus === "heading" ? heading.current : convertButton.current)?.focus();
    setFocus(null);
  }, [focus]);

  function startOver() {
    job.current?.abort();
    closePdf();
    releaseResult();
    setSource(null);
    setResult(null);
    setWork(null);
    setError("");
    setAllPages(true);
    setRange("");
    setRangeError("");
  }

  async function openFile(getFile: () => File | Promise<File>) {
    startOver();
    const controller = job.current = new AbortController();
    setWork({ kind: "opening" });
    setStatus("Opening your PDF.");
    let next: OpenPdf | undefined;
    try {
      const file = await getFile();
      controller.signal.throwIfAborted();
      // The ZIP code is fetched now too, so it still works if the connection drops.
      [next] = await Promise.all([openPdfFile(file, controller.signal), import("jszip").catch(() => null)]);
      const page = await next.document.getPage(1);
      const { width, height } = page.getViewport({ scale: 1 });
      controller.signal.throwIfAborted();
      opened.current = next;
      setSource({ file, pageCount: next.pageCount, firstPage: { width, height } });
      setStatus(`Opened. ${count(next.pageCount, "page")}.`);
      setFocus("heading");
    } catch (problem) {
      next?.close();
      if (controller.signal.aborted) return;
      setStatus("");
      setError(pdfErrorMessage(problem));
    }
    if (job.current === controller) setWork(null);
  }

  async function convert() {
    if (!source) return;
    const pages = allPages
      ? Array.from({ length: source.pageCount }, (_, index) => index + 1)
      : parsePageRange(range, source.pageCount)?.map((index) => index + 1);
    if (!pages) {
      setRangeError(`Enter page numbers from 1 to ${source.pageCount}, such as 1, 3-5.`);
      window.document.getElementById("pdf-image-range")?.focus();
      return;
    }
    releaseResult();
    setResult(null);
    setError("");
    const controller = job.current = new AbortController();
    setWork({ kind: "converting", done: 0, total: pages.length });
    setStatus(`Making ${count(pages.length, "image")}.`);
    let announced = 0;
    try {
      opened.current ??= await openPdfFile(source.file, controller.signal);
      const images = await convertPdfToImages(opened.current.document, pages, source.file.name, { format, dpi, quality }, controller.signal, (done) => {
        setWork({ kind: "converting", done, total: pages.length });
        // Every page would be too much to listen to.
        const quarter = Math.floor((done / pages.length) * 4);
        if (quarter > announced && quarter < 4) {
          announced = quarter;
          setStatus(`${quarter * 25}% done.`);
        }
      });
      if (controller.signal.aborted) return;
      const withUrls = images.map((image) => ({ ...image, url: URL.createObjectURL(image.thumbnail) }));
      urls.current = withUrls.map((image) => image.url);
      const size = formatBytes(images.reduce((sum, image) => sum + image.blob.size, 0));
      setResult({ images: withUrls, base: baseName(source.file.name), summary: `${count(images.length, `${format === "webp" ? "WebP" : format.toUpperCase()} image`)}, ${size} in total.` });
      setStatus("");
      setFocus("heading");
    } catch (problem) {
      if (isAbort(problem)) return;
      setStatus("");
      setError(pdfErrorMessage(problem));
    }
    if (job.current === controller) setWork(null);
  }

  function cancel() {
    const opening = work?.kind === "opening";
    job.current?.abort();
    closePdf();
    setWork(null);
    setStatus("Cancelled.");
    if (!opening) setFocus("convert");
  }

  async function downloadZip() {
    if (!result) return;
    setZipping(true);
    setError("");
    try {
      downloadBlobFile({ blob: await zipFiles(result.images), filename: `${result.base}-images.zip` });
      setStatus("Your ZIP file is ready.");
    } catch {
      setError("We could not make the ZIP file. Download the images one at a time instead.");
    }
    setZipping(false);
  }

  const drop = useFileDrop(!work && !zipping, ([file]) => { if (file) void openFile(() => file); });
  const opening = work?.kind === "opening";
  const reduced = result?.images.filter((image) => image.reducedDpi) ?? [];
  const example = source && imageSize(source.firstPage.width, source.firstPage.height, dpi);

  return (
    <div className="space-y-4">
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        // Opened by the buttons, which are what people and screen readers use.
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void openFile(() => file);
        }}
      />
      <p role="status" className="sr-only">{status}</p>

      {!source ? (
        <FileEntry
          drop={drop}
          opening={opening}
          title="Choose the PDF to convert"
          dropTitle="Drop to open this PDF"
          rejectedTitle="Only PDF files can be opened"
          button="Choose a PDF"
          limits="One file, up to 50 MB and 300 pages."
          privacy="Your PDF stays on your device."
          onChoose={() => input.current?.click()}
          onSample={() => void openFile(async () => (await (await import("@/features/pdf/samplePdfs")).createSamplePdfs())[0])}
          onCancel={cancel}
        />
      ) : null}

      <InlineError>{error}</InlineError>

      {source ? (
        <>
          <section aria-labelledby="pdf-image-file" className={cn(panel, "flex flex-wrap items-center gap-3")}>
            <FileText aria-hidden className="size-6 shrink-0 text-[var(--color-primary-text-strong)]" />
            <div className="min-w-0 flex-1 basis-48">
              <h2 id="pdf-image-file" ref={result ? undefined : heading} tabIndex={-1} className="break-words text-base font-bold text-[var(--color-text-primary)] outline-none">
                {/* Isolated, so a right-to-left name does not move the text around it. */}
                <bdi>{source.file.name}</bdi>
              </h2>
              <p className={secondaryText}>{count(source.pageCount, "page")}, {formatBytes(source.file.size)}</p>
            </div>
            <Button variant="secondary" disabled={Boolean(work) || zipping} onClick={() => input.current?.click()}>Choose another PDF</Button>
          </section>

          <form
            aria-label="Image settings"
            // The finished images no longer match the settings.
            onChange={() => { releaseResult(); setResult(null); }}
            className={cn(panel, "space-y-5")}
            onSubmit={(event) => { event.preventDefault(); if (!work && !zipping) void convert(); }}
          >
            {/* Only here to turn every setting off at once. The form has the name. */}
            <fieldset disabled={Boolean(work)} role="presentation">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
                <fieldset className="min-w-0 space-y-2">
                  <legend className={labelText}>Image type</legend>
                  <Choice name="format" value="jpg" title="JPG" checked={format === "jpg"} onChange={() => setFormat("jpg")}>Smaller files. Good for photos and sharing.</Choice>
                  <Choice name="format" value="png" title="PNG" checked={format === "png"} onChange={() => setFormat("png")}>Sharper text and lines. Larger files.</Choice>
                  {webp ? <Choice name="format" value="webp" title="WebP" checked={format === "webp"} onChange={() => setFormat("webp")}>Small files for websites. Some older programs cannot open them.</Choice> : null}
                </fieldset>
                <fieldset className="min-w-0 space-y-2">
                  <legend className={labelText}>Pages</legend>
                  <Choice name="pages" value="all" title={source.pageCount === 1 ? "The only page" : `All ${source.pageCount} pages`} checked={allPages} onChange={() => { setAllPages(true); setRangeError(""); }} />
                  <Choice name="pages" value="range" title="Choose pages" checked={!allPages} onChange={() => setAllPages(false)} />
                  {!allPages ? (
                    <div className="space-y-1.5">
                      <label htmlFor="pdf-image-range" className={labelText}>Page numbers</label>
                      <Input
                        id="pdf-image-range"
                        dir="ltr"
                        autoComplete="off"
                        value={range}
                        aria-invalid={Boolean(rangeError)}
                        aria-describedby={rangeError ? "pdf-image-range-error" : "pdf-image-range-help"}
                        onChange={(event) => { setRange(event.target.value); setRangeError(""); }}
                      />
                      {rangeError
                        ? <InlineError id="pdf-image-range-error">{rangeError}</InlineError>
                        : <p id="pdf-image-range-help" className={secondaryText}>For example 1, 3-5</p>}
                    </div>
                  ) : null}
                </fieldset>
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor="pdf-image-dpi" className={labelText}>Resolution</label>
                  <Select id="pdf-image-dpi" aria-describedby="pdf-image-size" value={dpi} onChange={(event) => setDpi(Number(event.target.value))}>
                    {RESOLUTIONS.map((item) => <option key={item.dpi} value={item.dpi}>{item.label}</option>)}
                  </Select>
                  {example ? (
                    <p id="pdf-image-size" className={secondaryText}>
                      Page 1 will be {example.width} by {example.height} pixels.
                      {example.reduced ? ` It is too large for ${dpi} dpi, so it will be ${example.dpi} dpi.` : ""}
                    </p>
                  ) : null}
                </div>
                {format !== "png" ? (
                  <div className="min-w-0 space-y-1.5">
                    <label htmlFor="pdf-image-quality" className={labelText}>{format === "webp" ? "WebP" : "JPG"} quality</label>
                    <Select id="pdf-image-quality" value={quality} onChange={(event) => setQuality(Number(event.target.value))}>
                      {QUALITIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </Select>
                  </div>
                ) : null}
              </div>
            </fieldset>

            {work?.kind === "converting" ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1 basis-56 space-y-1.5">
                  <p id="pdf-image-progress" className={labelText}>Making images: {work.done} of {work.total}</p>
                  <progress aria-labelledby="pdf-image-progress" value={work.done} max={work.total} className="block h-2.5 w-full accent-[var(--color-primary)]" />
                </div>
                <Button variant="secondary" onClick={cancel}>Cancel</Button>
              </div>
            ) : (
              <Button ref={convertButton} type="submit" size="lg" variant={result ? "secondary" : "primary"} disabled={zipping}>
                {result ? "Convert again" : `Convert to ${format === "webp" ? "WebP" : format.toUpperCase()}`}
              </Button>
            )}
          </form>
        </>
      ) : null}

      {result ? (
        <section aria-labelledby="pdf-image-result" className={cn(panel, "space-y-4")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id="pdf-image-result" ref={heading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text-primary)] outline-none">
                {result.images.length === 1 ? "Your image is ready" : "Your images are ready"}
              </h2>
              <p className={secondaryText}>{result.summary}</p>
            </div>
            {result.images.length > 1 ? (
              <Button size="lg" loading={zipping} onClick={() => void downloadZip()} leftIcon={<FileArchive aria-hidden className="size-5" />}>Download all as ZIP</Button>
            ) : null}
          </div>
          {reduced.length ? (
            <p className="rounded-lg border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3 py-2 text-sm leading-6 text-[var(--color-warning-text)]">
              {reduced.length === 1 ? `Page ${reduced[0].page} is` : `${reduced.length} pages are`} very large, so we used a lower resolution than you chose. The size of each image is shown below.
            </p>
          ) : null}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {result.images.map((image) => (
              <li key={image.page} className="flex min-w-0 flex-col gap-2 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-3">
                <div className="grid h-44 place-items-center rounded bg-[var(--color-surface-subtle)] p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- made in the browser, nothing to optimise */}
                  <img src={image.url} alt="" loading="lazy" className="max-h-40 max-w-full border border-[var(--color-border-default)] bg-white object-contain" />
                </div>
                <p className="text-sm leading-5 text-[var(--color-text-secondary)]">
                  <strong className="block text-[var(--color-text-primary)]">Page {image.page}</strong>
                  {image.width} by {image.height} pixels, {formatBytes(image.blob.size)}
                </p>
                <Button
                  className="mt-auto"
                  variant={result.images.length === 1 ? "primary" : "secondary"}
                  leftIcon={<Download aria-hidden className="size-4" />}
                  onClick={() => downloadBlobFile({ blob: image.blob, filename: image.name })}
                >
                  Download<span className="sr-only"> page {image.page}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
