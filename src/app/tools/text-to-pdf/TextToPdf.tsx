"use client";

import { useEffect, useRef, useState } from "react";
import { Button, InlineError, Input, Select, Textarea } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { baseName } from "@/features/pdf/output";
import { isAbort, pdfErrorMessage } from "@/features/pdf/pdfFile";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { count, Labelled, labelText, panel, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { cn } from "@/lib/cn";
import { cleanText, MAX_CHARACTERS, textProblems, textToPdf, type TextPdfOptions } from "./engine";

export default function TextToPdf() {
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const job = useRef<AbortController | null>(null);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [options, setOptions] = useState<TextPdfOptions>({ page: "a4", size: 12 });
  const [work, setWork] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ blob: Blob; pages: number; name: string } | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => { if (result) heading.current?.focus(); }, [result]);

  /** Fetched before it is needed, so the tool still works if the connection drops. */
  function prepare() {
    void Promise.all([loadTextFonts(), import("pdf-lib")]).catch(() => {});
  }

  async function openFile(file: File) {
    prepare();
    setResult(null);
    if (file.size > MAX_CHARACTERS * 4) return setError("This file is too long. The limit is 100,000 characters.");
    const bytes = await file.arrayBuffer();
    try {
      setText(cleanText(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
      setName(file.name.replace(/\.[a-z]+$/i, ""));
      setError("");
    } catch {
      setError("We could not read this file as text. Save it as plain text (UTF-8), or paste the text instead.");
    }
  }

  async function start() {
    const clean = cleanText(text);
    setResult(null);
    const stop = (message: string) => { setError(message); window.document.getElementById("text-source")?.focus(); };
    if (!clean.trim()) return stop("Type or paste some text first.");
    if (clean.length > MAX_CHARACTERS) return stop(`This text is too long. The limit is 100,000 characters and it has ${clean.length.toLocaleString("en-GB")}.`);
    setError("");
    const controller = job.current = new AbortController();
    setWork({ done: 0, total: 0 });
    try {
      const problems = await textProblems(clean);
      if (problems.length) {
        stop(`We cannot write these characters: ${problems.slice(0, 8).join(" ")} Remove or replace them.`);
      } else {
        const made = await textToPdf(clean, options, controller.signal, (done, total) => setWork({ done, total }));
        if (!controller.signal.aborted) setResult({ ...made, name: `${baseName(name || "text")}.pdf` });
      }
    } catch (problem) {
      if (!isAbort(problem)) setError(pdfErrorMessage(problem));
    }
    if (job.current === controller) setWork(null);
  }

  return (
    <div className="space-y-4">
      <input ref={input} type="file" accept=".txt,.md,.csv,.log,.xml,text/plain" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void openFile(file); }} />
      <form aria-label="Text and settings" className={cn(panel, "space-y-5")} onSubmit={(event) => { event.preventDefault(); if (!work) void start(); }}>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="text-source" className={labelText}>Your text</label>
            <Button size="sm" variant="secondary" disabled={Boolean(work)} onClick={() => input.current?.click()}>Open a text file</Button>
          </div>
          <Textarea id="text-source" dir="auto" rows={12} value={text} aria-describedby="text-source-help text-error" aria-invalid={Boolean(error)} onFocus={prepare} onChange={(event) => { setText(event.target.value); setResult(null); }} />
          <p id="text-source-help" className={secondaryText}>English, Arabic or both. Your text stays on your device.</p>
        </div>
        <InlineError id="text-error">{error}</InlineError>
        <div className={settingsGrid}>
          <Labelled id="text-name" label="File name (optional)">
            <Input id="text-name" dir="auto" autoComplete="off" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
          </Labelled>
          <Labelled id="text-page" label="Page size">
            <Select id="text-page" value={options.page} onChange={(event) => { setOptions({ ...options, page: event.target.value as TextPdfOptions["page"] }); setResult(null); }}>
              <option value="a4">A4</option><option value="letter">US Letter</option>
            </Select>
          </Labelled>
          <Labelled id="text-size" label="Text size">
            <Select id="text-size" value={options.size} onChange={(event) => { setOptions({ ...options, size: Number(event.target.value) }); setResult(null); }}>
              <option value={10}>Small</option><option value={12}>Medium</option><option value={16}>Large</option><option value={20}>Extra large</option>
            </Select>
          </Labelled>
        </div>
        {work ? (
          <div className="flex flex-wrap items-center gap-3">
            <progress aria-label="Making your PDF" {...(work.total ? { value: work.done, max: work.total } : {})} className="block h-2.5 min-w-0 flex-1 basis-56 accent-[var(--color-primary)]" />
            <Button variant="secondary" onClick={() => { job.current?.abort(); setWork(null); }}>Cancel</Button>
          </div>
        ) : <Button type="submit" size="lg" variant={result ? "secondary" : "primary"}>{result ? "Make PDF again" : "Make PDF"}</Button>}
      </form>
      {result ? (
        <section aria-labelledby="text-pdf-result" className={cn(panel, "flex flex-wrap items-center justify-between gap-3")}>
          <div>
            <h2 id="text-pdf-result" ref={heading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text-primary)] outline-none">Your PDF is ready</h2>
            <p className={secondaryText}>{count(result.pages, "page")}. The text can be selected and copied.</p>
          </div>
          <Button size="lg" onClick={() => downloadBlobFile({ blob: result.blob, filename: result.name })}>Download</Button>
        </section>
      ) : null}
    </div>
  );
}
