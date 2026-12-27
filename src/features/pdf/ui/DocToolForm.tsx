"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, FileText } from "lucide-react";
import { Button, InlineError } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { baseName } from "../output";
import { isAbort } from "../pdfFile";
import { SettingError, type JobOutput } from "./PdfToolForm";
import { FileEntry, formatBytes, labelText, panel, secondaryText } from "./parts";
import { cn } from "@/lib/cn";

/** Like PdfToolForm, for files that pdf.js does not open: Word, Excel and locked PDFs. */
export function DocToolForm<Details>({ kind, accept, dropType, limits, action, open, run, explain, children }: {
  /** Such as "Word file". */
  kind: string;
  accept: string;
  dropType: string;
  limits: string;
  action: string;
  open: (file: File, signal: AbortSignal) => Promise<Details>;
  run: (context: { file: File; base: string; details: Details; signal: AbortSignal; onProgress: (done: number, total: number) => void }) => Promise<JobOutput>;
  /** A plain message for any problem. */
  explain: (problem: unknown) => string;
  children?: (source: { details: Details; settingError: { field: string; message: string } | null }) => ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const job = useRef<AbortController | null>(null);
  const [source, setSource] = useState<{ file: File; details: Details } | null>(null);
  const [output, setOutput] = useState<JobOutput | null>(null);
  const [work, setWork] = useState<"opening" | { done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [settingError, setSettingError] = useState<{ field: string; message: string } | null>(null);
  const [status, setStatus] = useState("");
  const [focus, setFocus] = useState(false);

  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    if (!focus) return;
    heading.current?.focus();
    setFocus(false);
  }, [focus]);

  async function openFile(file: File) {
    job.current?.abort();
    const controller = job.current = new AbortController();
    setSource(null); setOutput(null); setError(""); setSettingError(null);
    setWork("opening");
    setStatus(`Opening your ${kind}.`);
    try {
      const details = await open(file, controller.signal);
      controller.signal.throwIfAborted();
      setSource({ file, details });
      setStatus("Opened.");
      setFocus(true);
    } catch (problem) {
      if (isAbort(problem) || controller.signal.aborted) return;
      setStatus("");
      setError(explain(problem));
    }
    if (job.current === controller) setWork(null);
  }

  async function start() {
    if (!source) return;
    setOutput(null); setError(""); setSettingError(null);
    const controller = job.current = new AbortController();
    setWork({ done: 0, total: 0 });
    setStatus("Working.");
    try {
      const result = await run({ ...source, base: baseName(source.file.name), signal: controller.signal, onProgress: (done, total) => { if (!controller.signal.aborted) setWork({ done, total }); } });
      if (controller.signal.aborted) return;
      setOutput(result);
      setStatus("");
      setFocus(true);
    } catch (problem) {
      if (isAbort(problem) || controller.signal.aborted) return;
      setStatus("");
      if (problem instanceof SettingError) {
        setSettingError({ field: problem.field, message: problem.message });
        window.setTimeout(() => window.document.getElementById(problem.field)?.focus());
      } else setError(explain(problem));
    }
    if (job.current === controller) setWork(null);
  }

  const cancel = () => { job.current?.abort(); setWork(null); setStatus("Cancelled."); };
  const drop = useFileDrop(!work, ([file]) => { if (file) void openFile(file); }, dropType);
  const file = output?.files[0];
  return (
    <div className="space-y-4">
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(event) => { const next = event.target.files?.[0]; event.target.value = ""; if (next) void openFile(next); }} />
      <p role="status" className="sr-only">{status}</p>
      {!source ? (
        <FileEntry drop={drop} opening={work === "opening"} title={`Choose your ${kind}`} dropTitle="Drop to open this file" rejectedTitle={`Only a ${kind} can be opened`} button={`Choose a ${kind}`} limits={limits} privacy="Your file stays on your device." onChoose={() => input.current?.click()} onCancel={cancel} />
      ) : null}
      <InlineError>{error}</InlineError>
      {source ? (
        <>
          <section aria-labelledby="doc-tool-file" className={cn(panel, "flex flex-wrap items-center gap-3")}>
            <FileText aria-hidden className="size-6 shrink-0 text-[var(--color-primary-text-strong)]" />
            <div className="min-w-0 flex-1 basis-48">
              <h2 id="doc-tool-file" ref={output ? undefined : heading} tabIndex={-1} className="break-words text-base font-bold text-[var(--color-text-primary)] outline-none"><bdi>{source.file.name}</bdi></h2>
              <p className={secondaryText}>{formatBytes(source.file.size)}</p>
            </div>
            <Button variant="secondary" disabled={Boolean(work)} onClick={() => input.current?.click()}>Choose another file</Button>
          </section>
          <form aria-label="Settings" noValidate className={cn(panel, "space-y-5")} onChange={() => setOutput(null)} onSubmit={(event) => { event.preventDefault(); if (!work) void start(); }}>
            <fieldset disabled={Boolean(work)} role="presentation" className="min-w-0">{children?.({ details: source.details, settingError })}</fieldset>
            {work && work !== "opening" ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1 basis-56 space-y-1.5">
                  <p id="doc-tool-progress" className={labelText}>{work.total ? `Working: ${work.done} of ${work.total}` : "Working"}</p>
                  <progress aria-labelledby="doc-tool-progress" {...(work.total ? { value: work.done, max: work.total } : {})} className="block h-2.5 w-full accent-[var(--color-primary)]" />
                </div>
                <Button variant="secondary" onClick={cancel}>Cancel</Button>
              </div>
            ) : <Button type="submit" size="lg" variant={output ? "secondary" : "primary"}>{action}{output ? " again" : ""}</Button>}
          </form>
        </>
      ) : null}
      {output ? (
        <section aria-labelledby="doc-tool-result" className={cn(panel, "space-y-4")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-56">
              <h2 id="doc-tool-result" ref={heading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text-primary)] outline-none">{output.title}</h2>
              <p className={secondaryText}>{output.summary}</p>
            </div>
            {file ? <Button size="lg" leftIcon={<Download aria-hidden className="size-5" />} onClick={() => downloadBlobFile({ blob: file.blob, filename: file.name })}>Download</Button> : null}
          </div>
          {output.extra}
        </section>
      ) : null}
    </div>
  );
}
