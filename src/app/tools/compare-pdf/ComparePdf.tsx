"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FileText } from "lucide-react";
import { Button, InlineError } from "@/components/ui";
import { baseName } from "@/features/pdf/output";
import { isAbort, openPdfFile, pdfErrorMessage, untilAborted, type OpenPdf } from "@/features/pdf/pdfFile";
import { canvasToBlob, releaseCanvas, renderPdfPage } from "@/features/pdf/renderPage";
import { groupLines, readPieces, splitLine } from "@/features/pdf/textLines";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { count, labelText, Notice, panel, secondaryText } from "@/features/pdf/ui/parts";
import { cn } from "@/lib/cn";
import { compareImages, compareWords, type Box, type WordChange } from "./compare";

const DPI = 80;
type Loaded = { file: File; opened: OpenPdf };
type Pair = {
  page: number;
  /** Which file has this page. */
  only?: "first" | "second";
  sizes: boolean;
  boxes: Box[];
  words: WordChange[] | null;
  hasText: boolean;
};
type Shown = { page: number; first?: string; second?: string };

async function wordsOf(document: OpenPdf["document"], page: number, signal: AbortSignal) {
  return groupLines((await readPieces(document, page, signal)).pieces).map((line) => splitLine(line, Infinity)[0].text).join(" ");
}
const changed = (pair: Pair) => Boolean(pair.only) || pair.sizes || pair.boxes.length > 0 || Boolean(pair.words?.some((word) => word.kind !== "same")) || (pair.hasText && pair.words === null);

function summary(first: File, second: File, pairs: Pair[]) {
  const lines = ["PDF comparison", `First: ${first.name}`, `Second: ${second.name}`, "", `Pages with differences: ${pairs.filter(changed).map(({ page }) => page).join(", ") || "none found"}`, ""];
  for (const pair of pairs.filter(changed)) {
    lines.push(`Page ${pair.page}`);
    if (pair.only) lines.push(`  Only in the ${pair.only} PDF.`);
    if (pair.sizes) lines.push("  The page size is different.");
    if (pair.boxes.length) lines.push(`  Areas that look different: ${pair.boxes.length}`);
    for (const word of pair.words ?? []) if (word.kind !== "same") lines.push(`  ${word.kind === "removed" ? "Removed" : "Added"}: ${word.text}`);
    lines.push("");
  }
  lines.push("This lists differences in how pages look and in their words. It does not explain what they mean. Read both documents before you rely on it.");
  return lines.join("\r\n");
}

export default function ComparePdf() {
  const inputs = { first: useRef<HTMLInputElement>(null), second: useRef<HTMLInputElement>(null) };
  const heading = useRef<HTMLHeadingElement>(null);
  const job = useRef<AbortController | null>(null);
  const [files, setFiles] = useState<{ first?: Loaded; second?: Loaded }>({});
  const current = useRef(files);
  const [work, setWork] = useState<{ done: number; total: number } | "opening" | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pairs, setPairs] = useState<Pair[] | null>(null);
  const [at, setAt] = useState(0);
  const [onlyChanged, setOnlyChanged] = useState(true);
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => { current.current = files; });
  useEffect(() => () => {
    job.current?.abort();
    current.current.first?.opened.close();
    current.current.second?.opened.close();
  }, []);
  useEffect(() => { if (pairs) heading.current?.focus(); }, [pairs]);

  async function choose(side: "first" | "second", file: File) {
    job.current?.abort();
    const controller = job.current = new AbortController();
    setError(""); setPairs(null); setShown(null); setWork("opening");
    setStatus("Opening your PDF.");
    try {
      const opened = await openPdfFile(file, controller.signal);
      files[side]?.opened.close();
      setFiles((now) => ({ ...now, [side]: { file, opened } }));
      setStatus(`Opened. ${count(opened.pageCount, "page")}.`);
    } catch (problem) {
      if (isAbort(problem)) return;
      setStatus("");
      setError(pdfErrorMessage(problem));
    }
    if (job.current === controller) setWork(null);
  }

  async function start() {
    const { first, second } = files;
    if (!first || !second) return;
    const controller = job.current = new AbortController();
    const { signal } = controller;
    const [a, b] = [first.opened, second.opened];
    const total = Math.max(a.pageCount, b.pageCount);
    setError(""); setPairs(null); setShown(null); setWork({ done: 0, total }); setStatus("Comparing.");
    try {
      const found: Pair[] = [];
      for (let page = 1; page <= total; page += 1) {
        signal.throwIfAborted();
        if (page > a.pageCount || page > b.pageCount) found.push({ page, only: page > a.pageCount ? "second" : "first", sizes: false, boxes: [], words: [], hasText: false });
        else {
          const [one, two] = [await renderPdfPage(a.document, page, DPI, signal), await renderPdfPage(b.document, page, DPI, signal)];
          const read = ({ canvas, width, height }: typeof one) => canvas.getContext("2d")!.getImageData(0, 0, width, height);
          const sizes = Math.abs(one.width - two.width) > 2 || Math.abs(one.height - two.height) > 2;
          const boxes = compareImages(read(one), read(two));
          releaseCanvas(one.canvas);
          releaseCanvas(two.canvas);
          const [before, after] = [await wordsOf(a.document, page, signal), await wordsOf(b.document, page, signal)];
          found.push({ page, sizes, boxes, words: compareWords(before, after), hasText: Boolean(before || after) });
        }
        setWork({ done: page, total });
      }
      setPairs(found);
      const different = found.filter(changed).length;
      setOnlyChanged(different > 0);
      setAt(0);
      setStatus("");
    } catch (problem) {
      if (isAbort(problem) || signal.aborted) return;
      setStatus("");
      setError(pdfErrorMessage(problem));
    }
    if (job.current === controller) setWork(null);
  }

  const listed = pairs?.filter((pair) => !onlyChanged || changed(pair)) ?? [];
  const pair = listed[Math.min(at, listed.length - 1)];
  const pageShown = pair?.page;

  // Draws the two pages being looked at. Only these are kept.
  useEffect(() => {
    const { first, second } = current.current;
    if (!pageShown || !first || !second) return;
    const controller = new AbortController();
    const urls: string[] = [];
    void (async () => {
      const next: Shown = { page: pageShown };
      for (const [side, { opened }] of [["first", first], ["second", second]] as const) {
        if (pageShown > opened.pageCount) continue;
        const { canvas } = await renderPdfPage(opened.document, pageShown, 130, controller.signal);
        const url = URL.createObjectURL(await untilAborted(canvasToBlob(canvas, "image/png"), controller.signal));
        releaseCanvas(canvas);
        urls.push(url);
        next[side] = url;
      }
      if (!controller.signal.aborted) setShown(next);
    })().catch(() => {});
    return () => {
      controller.abort();
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [pageShown]);

  const names = { first: "First PDF", second: "Second PDF" } as const;
  const busy = Boolean(work);
  // Two files dropped together fill both places. One goes to the first empty place.
  useFileDrop(!busy, (dropped) => void (async () => {
    const sides = files.first && !files.second ? ["second", "first"] as const : ["first", "second"] as const;
    for (const [index, file] of dropped.slice(0, 2).entries()) await choose(sides[index], file);
  })());
  const different = pairs?.filter(changed).length ?? 0;
  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">{status}</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
        {(["first", "second"] as const).map((side) => {
          const loaded = files[side];
          return (
            <section key={side} aria-label={names[side]} className={cn(panel, "space-y-3", !loaded && "border-dashed")}>
              <input ref={inputs[side]} type="file" accept="application/pdf,.pdf" className="hidden" data-side={side} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void choose(side, file); }} />
              <h2 className="text-base font-bold text-[var(--color-text-primary)]">{names[side]}{side === "first" ? " (older)" : " (newer)"}</h2>
              {loaded ? <p className="flex items-start gap-2 text-sm text-[var(--color-text-primary)]"><FileText aria-hidden className="mt-0.5 size-5 shrink-0" /><span className="min-w-0 break-words"><bdi>{loaded.file.name}</bdi>, {count(loaded.opened.pageCount, "page")}</span></p> : <p className={secondaryText}>One file, up to 50 MB and 300 pages.</p>}
              <Button variant={loaded ? "secondary" : "primary"} disabled={busy} onClick={() => inputs[side].current?.click()}>{loaded ? "Choose another" : `Choose the ${side} PDF`}</Button>
            </section>
          );
        })}
      </div>
      {!files.first || !files.second ? <p className={secondaryText}><strong className="text-[var(--color-text-primary)]">Both PDFs stay on your device.</strong> No account or email needed.</p> : null}
      <InlineError>{error}</InlineError>
      {work === "opening" ? <div className="flex items-center gap-3"><p className={secondaryText}>Opening your PDF</p><Button variant="secondary" onClick={() => { job.current?.abort(); setWork(null); setStatus("Cancelled."); }}>Cancel</Button></div> : work ? (
        <div className={cn(panel, "flex flex-wrap items-center gap-3")}>
          <div className="min-w-0 flex-1 basis-56 space-y-1.5"><p id="compare-progress" className={labelText}>Comparing page {Math.min(work.done + 1, work.total)} of {work.total}</p><progress aria-labelledby="compare-progress" value={work.done} max={work.total} className="block h-2.5 w-full accent-[var(--color-primary)]" /></div>
          <Button variant="secondary" onClick={() => { job.current?.abort(); setWork(null); setStatus("Cancelled."); }}>Cancel</Button>
        </div>
      ) : files.first && files.second ? <Button size="lg" variant={pairs ? "secondary" : "primary"} onClick={() => void start()}>Compare{pairs ? " again" : ""}</Button> : null}
      {pairs && files.first && files.second ? (
        <section aria-labelledby="compare-result" className={cn(panel, "space-y-4")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-64">
              <h2 id="compare-result" ref={heading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text-primary)] outline-none">{different ? `${count(different, "page")} with differences` : "We found no differences"}</h2>
              <p className={secondaryText}>{different ? "Pages are compared by number, so a page added in the middle makes every later page look different." : "The pages look the same and have the same words. Very small changes may be missed."}</p>
            </div>
            <Button variant="secondary" leftIcon={<Download aria-hidden className="size-4" />} onClick={() => downloadBlobFile({ blob: new Blob([summary(files.first!.file, files.second!.file, pairs)], { type: "text/plain;charset=utf-8" }), filename: `${baseName(files.second!.file.name)}-comparison.txt` })}>Download the list</Button>
          </div>
          {different && different < pairs.length ? <label className={cn(labelText, "flex min-h-11 items-center gap-2.5")}><input type="checkbox" checked={onlyChanged} onChange={(event) => { setOnlyChanged(event.target.checked); setAt(0); }} className="size-5 accent-[var(--color-primary)]" />Show only pages with differences</label> : null}
          {pair ? (
            <>
              <div role="group" aria-label="Pages" className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" disabled={at <= 0} leftIcon={<ChevronLeft aria-hidden className="size-4" />} onClick={() => setAt(at - 1)}>Previous</Button>
                <p aria-live="polite" className={labelText}>Page {pair.page}{pair.boxes.length ? `: ${count(pair.boxes.length, "area")} that ${pair.boxes.length === 1 ? "looks" : "look"} different` : ""}</p>
                <Button size="sm" variant="secondary" disabled={at >= listed.length - 1} onClick={() => setAt(at + 1)}>Next<ChevronRight aria-hidden className="ml-1 size-4" /></Button>
              </div>
              {pair.only ? <Notice>Page {pair.page} is only in the {pair.only} PDF.</Notice> : null}
              {pair.sizes ? <Notice>The two pages have different sizes, so the marked areas may not line up.</Notice> : null}
              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
                {(["first", "second"] as const).map((side) => (
                  <figure key={side} className="min-w-0">
                    <figcaption className={cn(labelText, "mb-1")}>{names[side]}</figcaption>
                    <div className="relative border border-[var(--color-border-default)] bg-white">
                      {shown?.page === pair.page && shown[side] ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element -- drawn here from the person's own file */}
                          <img src={shown[side]} alt={`Page ${pair.page} of the ${side} PDF`} className="block w-full" />
                          {pair.boxes.map((box, index) => <span key={index} aria-hidden className="pointer-events-none absolute border-2 border-[#b3261e] bg-[#b3261e]/10" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }} />)}
                        </>
                      ) : <p className="grid min-h-40 place-items-center p-4 text-sm text-[#475063]">{pair.only && pair.only !== side ? "No such page" : "Drawing the page"}</p>}
                    </div>
                  </figure>
                ))}
              </div>
              <div className="space-y-1">
                <h3 className={labelText}>Words</h3>
                {pair.only ? null : !pair.hasText ? <p className={secondaryText}>These pages have no text to compare. They may be scans.</p> : pair.words === null ? <p className={secondaryText}>The text is too different to list word by word.</p> : pair.words.every((word) => word.kind === "same") ? <p className={secondaryText}>The words are the same.</p> : (
                  <p dir="auto" className="max-h-80 overflow-auto rounded-lg border border-[var(--color-border-default)] p-3 text-sm leading-7 text-[var(--color-text-primary)]" tabIndex={0} role="region" aria-label="Changed words">
                    {pair.words.map((word, index) => word.kind === "same" ? <span key={index}>{word.text.split(" ").length > 24 ? `${word.text.split(" ").slice(0, 10).join(" ")} … ${word.text.split(" ").slice(-10).join(" ")}` : word.text} </span>
                      : word.kind === "removed" ? <del key={index} className="rounded bg-[var(--color-danger-bg)] px-0.5 text-[var(--color-danger-text)]"><span className="sr-only">removed: </span>{word.text}</del>
                      : <ins key={index} className="mx-1 rounded bg-[var(--color-success-bg)] px-0.5 text-[var(--color-success-text)]"><span className="sr-only">added: </span>{word.text}</ins>)}
                  </p>
                )}
              </div>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
