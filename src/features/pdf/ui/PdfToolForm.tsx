"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, FileArchive, FileText } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button, InlineError } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { isAbort, openPdfFile, pdfErrorMessage, type OpenPdf } from "@/features/pdf/pdfFile";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { cn } from "@/lib/cn";
import { baseName, zipFiles, type NamedBlob } from "@/features/pdf/output";
import { count, FileEntry, formatBytes, labelText, panel, secondaryText } from "./parts";

export type JobContext = {
  file: File;
  /** The file's name without its ending, safe for downloads. */
  base: string;
  pageCount: number;
  document: PDFDocumentProxy;
  signal: AbortSignal;
  onProgress: (done: number, total: number) => void;
};
export type JobOutput = {
  /** Empty when there is nothing worth saving. Say why in `title` and `summary`. */
  files: NamedBlob[];
  title: string;
  summary: string;
  zipName?: string;
  extra?: ReactNode;
};
/** Thrown for a setting that needs changing. `field` is the id to return to. */
export class SettingError extends Error {
  constructor(message: string, readonly field: string) { super(message); }
}

type Source = { file: File; pageCount: number; document: PDFDocumentProxy; details?: unknown };

/** One PDF in, settings, one button, one result. Every one-step PDF tool uses this. */
export function PdfToolForm<Details = undefined>({ action, prepare, inspect, run, keepOpen = false, canRun = true, onOpen, children }: {
  action: string;
  /** For tools that show pages: cancelling a job leaves the PDF open. */
  keepOpen?: boolean;
  /** False when the settings show that there is nothing to do. */
  canRun?: boolean;
  /** Called for each new file, so settings from the last one can be cleared. */
  onOpen?: (details: Details, pageCount: number) => void;
  /** Loads anything else the tool needs, such as fonts. */
  prepare?: () => Promise<unknown>;
  /** Reads something from the file for the settings to use. */
  inspect?: (pdf: OpenPdf, file: File) => Promise<Details>;
  run: (context: JobContext) => Promise<JobOutput>;
  children?: (source: {
    pageCount: number; details: Details; settingError: { field: string; message: string } | null; file: File; document: PDFDocumentProxy;
    /** For changes that are not made in a form field. The finished file no longer matches. */
    changed: () => void;
  }) => ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const job = useRef<AbortController | null>(null);
  // Empty after cancelling, because that ends the PDF worker.
  const opened = useRef<OpenPdf | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [output, setOutput] = useState<JobOutput | null>(null);
  const [work, setWork] = useState<"opening" | { done: number; total: number } | null>(null);
  const [zipping, setZipping] = useState(false);
  const [error, setError] = useState("");
  const [settingError, setSettingError] = useState<{ field: string; message: string } | null>(null);
  const [status, setStatus] = useState("");
  const [focus, setFocus] = useState<"heading" | "button" | null>(null);

  function closePdf() {
    opened.current?.close();
    opened.current = null;
  }

  useEffect(() => () => {
    job.current?.abort();
    opened.current?.close();
  }, []);

  // Runs once the new state is on the page, so there is something to focus.
  useEffect(() => {
    if (!focus) return;
    (focus === "heading" ? heading.current : button.current)?.focus();
    setFocus(null);
  }, [focus]);

  async function openFile(getFile: () => File | Promise<File>) {
    job.current?.abort();
    closePdf();
    setSource(null);
    setOutput(null);
    setError("");
    setSettingError(null);
    const controller = job.current = new AbortController();
    setWork("opening");
    setStatus("Opening your PDF.");
    let next: OpenPdf | undefined;
    try {
      const file = await getFile();
      controller.signal.throwIfAborted();
      // The rest of the tool is fetched now too, so it still works if the connection drops.
      [next] = await Promise.all([openPdfFile(file, controller.signal), import("pdf-lib").catch(() => null), import("jszip").catch(() => null), prepare?.().catch(() => null)]);
      const details = await inspect?.(next, file);
      controller.signal.throwIfAborted();
      opened.current = next;
      onOpen?.(details as Details, next.pageCount);
      setSource({ file, pageCount: next.pageCount, document: next.document, details });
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

  async function start() {
    if (!source) return;
    setOutput(null);
    setError("");
    setSettingError(null);
    const controller = job.current = new AbortController();
    setWork({ done: 0, total: 0 });
    setStatus("Working.");
    let announced = 0;
    try {
      opened.current ??= await openPdfFile(source.file, controller.signal);
      const result = await run({
        file: source.file,
        base: baseName(source.file.name),
        pageCount: source.pageCount,
        document: opened.current.document,
        signal: controller.signal,
        onProgress(done, total) {
          if (controller.signal.aborted) return;
          setWork({ done, total });
          // Every page would be too much to listen to.
          const quarter = Math.floor((done / total) * 4);
          if (quarter > announced && quarter < 4) {
            announced = quarter;
            setStatus(`${quarter * 25}% done.`);
          }
        },
      });
      if (controller.signal.aborted) return;
      setOutput(result);
      setStatus("");
      setFocus("heading");
    } catch (problem) {
      if (isAbort(problem) || controller.signal.aborted) return;
      setStatus("");
      if (problem instanceof SettingError) {
        setSettingError({ field: problem.field, message: problem.message });
        window.setTimeout(() => window.document.getElementById(problem.field)?.focus());
      } else setError(pdfErrorMessage(problem));
    }
    if (job.current === controller) setWork(null);
  }

  function cancel() {
    const wasOpening = work === "opening";
    job.current?.abort();
    if (wasOpening || !keepOpen) closePdf();
    setWork(null);
    setStatus("Cancelled.");
    if (!wasOpening) setFocus("button");
  }

  async function downloadZip() {
    if (!output) return;
    setZipping(true);
    try {
      downloadBlobFile({ blob: await zipFiles(output.files), filename: output.zipName ?? "files.zip" });
      setStatus("Your ZIP file is ready.");
    } catch {
      setError("We could not make the ZIP file. Download the files one at a time instead.");
    }
    setZipping(false);
  }

  const busy = Boolean(work) || zipping;
  const drop = useFileDrop(!busy, ([file]) => { if (file) void openFile(() => file); });
  const single = output?.files.length === 1 ? output.files[0] : undefined;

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
          opening={work === "opening"}
          title="Choose your PDF"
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
          <section aria-labelledby="pdf-tool-file" className={cn(panel, "flex flex-wrap items-center gap-3")}>
            <FileText aria-hidden className="size-6 shrink-0 text-[var(--color-primary-text-strong)]" />
            <div className="min-w-0 flex-1 basis-48">
              {/* Isolated, so a right-to-left name does not move the text around it. */}
              <h2 id="pdf-tool-file" ref={output ? undefined : heading} tabIndex={-1} className="break-words text-base font-bold text-[var(--color-text-primary)] outline-none"><bdi>{source.file.name}</bdi></h2>
              <p className={secondaryText}>{count(source.pageCount, "page")}, {formatBytes(source.file.size)}</p>
            </div>
            <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>Choose another PDF</Button>
          </section>
          <form
            aria-label="Settings"
            noValidate
            className={cn(panel, "space-y-5")}
            // The finished file no longer matches the settings.
            onChange={() => setOutput(null)}
            onSubmit={(event) => { event.preventDefault(); if (!busy) void start(); }}>
            {children ? (
              // Only here to turn every setting off at once. The form has the name.
              <fieldset disabled={Boolean(work)} role="presentation" className="min-w-0">
                {children({ pageCount: source.pageCount, details: source.details as Details, settingError, file: source.file, document: source.document, changed: () => setOutput(null) })}
              </fieldset>
            ) : null}
            {work && work !== "opening" ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1 basis-56 space-y-1.5">
                  <p id="pdf-tool-progress" className={labelText}>{work.total ? `Working: ${work.done} of ${work.total}` : "Working"}</p>
                  <progress aria-labelledby="pdf-tool-progress" {...(work.total ? { value: work.done, max: work.total } : {})} className="block h-2.5 w-full accent-[var(--color-primary)]" />
                </div>
                <Button variant="secondary" onClick={cancel}>Cancel</Button>
              </div>
            ) : !canRun ? null : (
              <Button ref={button} type="submit" size="lg" variant={output ? "secondary" : "primary"} disabled={zipping}>{action}{output ? " again" : ""}</Button>
            )}
          </form>
        </>
      ) : null}
      {output ? (
        <section aria-labelledby="pdf-tool-result" className={cn(panel, "space-y-4")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-56">
              <h2 id="pdf-tool-result" ref={heading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text-primary)] outline-none">{output.title}</h2>
              <p className={secondaryText}>{output.summary}</p>
            </div>
            {single ? <Button size="lg" leftIcon={<Download aria-hidden className="size-5" />} onClick={() => downloadBlobFile({ blob: single.blob, filename: single.name })}>Download</Button> : null}
            {output.files.length > 1 ? <Button size="lg" loading={zipping} leftIcon={<FileArchive aria-hidden className="size-5" />} onClick={() => void downloadZip()}>Download all as ZIP</Button> : null}
          </div>
          {output.extra}
          {output.files.length > 1 ? (
            <ul className="divide-y divide-[var(--color-border-default)] rounded-lg border border-[var(--color-border-default)]">
              {output.files.map((item) => (
                <li key={item.name} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0 break-words text-sm text-[var(--color-text-primary)]"><bdi>{item.name}</bdi> <span className="text-[var(--color-text-secondary)]">{formatBytes(item.blob.size)}</span></span>
                  <Button size="sm" variant="secondary" leftIcon={<Download aria-hidden className="size-4" />} onClick={() => downloadBlobFile({ blob: item.blob, filename: item.name })}>Download<span className="sr-only"> {item.name}</span></Button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
