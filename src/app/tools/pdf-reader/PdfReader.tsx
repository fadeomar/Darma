"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Info, LayoutGrid, ListTree, Maximize, Minimize, Minus, Plus, RotateCw, Search, X } from "lucide-react";
import { Button, CopyButton, InlineError, Input } from "@/components/ui";
import { editorButton, pressed } from "@/features/pdf/page/editorStyles";
import { PageThumbnail } from "@/features/pdf/page/PageThumbnail";
import { PageView, type ViewSurface, type ZoomSetting } from "@/features/pdf/page/PageView";
import { isAbort, openPdfFile, pdfErrorMessage, type OpenPdf } from "@/features/pdf/pdfFile";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { count, FileEntry, formatBytes, labelText, secondaryText } from "@/features/pdf/ui/parts";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { cn } from "@/lib/cn";
import { findInPage, MAX_MATCHES, type Match } from "./search";
import "./reader.css";

type OutlineItem = { id: string; title: string; depth: number; page: number | null; url: string | null };
type Panel = "pages" | "contents" | "search" | "info" | null;
type Source = { file: File; opened: OpenPdf; outline: OutlineItem[]; title: string; author: string };

async function readOutline(document: OpenPdf["document"]): Promise<OutlineItem[]> {
  const items: OutlineItem[] = [];
  type Node = Awaited<ReturnType<typeof document.getOutline>>[number];
  const walk = async (nodes: Node[], depth: number) => {
    for (const node of nodes) {
      if (items.length >= 2000) return;
      let page: number | null = null;
      try {
        const place = typeof node.dest === "string" ? await document.getDestination(node.dest) : node.dest;
        if (place?.[0] && typeof place[0] === "object") page = await document.getPageIndex(place[0]) + 1;
        else if (typeof place?.[0] === "number") page = place[0] + 1;
      } catch { /* The entry points nowhere. It is still shown. */ }
      items.push({ id: String(items.length), title: node.title.trim() || "Untitled", depth, page, url: /^https?:/i.test(node.url ?? "") ? node.url : null });
      if (node.items?.length && depth < 8) await walk(node.items, depth + 1);
    }
  };
  await walk(await document.getOutline() ?? [], 0);
  return items;
}

/** Text of each piece on the page, in the order pdf.js draws it. */
async function pageStrings(document: OpenPdf["document"], number: number) {
  const { items } = await (await document.getPage(number)).getTextContent();
  return items.flatMap((item) => "str" in item ? [item.str + (item.hasEOL ? "\n" : "")] : []);
}

function TextOverPage({ document, page, rotation, view, matches, current }: { document: OpenPdf["document"]; page: number; rotation: number; view: ViewSurface; matches: Match[]; current: Match | null }) {
  const holder = useRef<HTMLDivElement>(null);
  const [parts, setParts] = useState<{ element: HTMLElement; from: number; to: number }[]>([]);
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    let layer: { cancel: () => void } | undefined;
    let active = true;
    void (async () => {
      const { TextLayer } = await import("pdfjs-dist");
      const source = await document.getPage(page);
      const content = await source.getTextContent();
      if (!active) return;
      element.replaceChildren();
      const made = new TextLayer({ textContentSource: content, container: element, viewport: source.getViewport({ scale: view.scale, rotation: view.angle }) });
      layer = made;
      await made.render();
      if (!active) return;
      let at = 0;
      const texts = content.items.flatMap((item) => "str" in item ? [item] : []);
      setParts(texts.map((item, index) => {
        const from = at;
        at += item.str.length + (item.hasEOL ? 1 : 0);
        return { element: made.textDivs[index] as HTMLElement, from, to: from + item.str.length };
      }).filter((part) => part.element));
    })().catch(() => {});
    return () => { active = false; layer?.cancel(); };
  }, [document, page, rotation, view.angle, view.scale]);
  useEffect(() => {
    let first: HTMLElement | undefined;
    for (const { element, from, to } of parts) {
      const touches = (match: Match) => match.page === page && match.start < to && match.start + match.length > from;
      const now = Boolean(current && touches(current));
      element.classList.toggle("found", matches.some(touches));
      element.classList.toggle("found-now", now);
      if (now) first ??= element;
    }
    first?.scrollIntoView({ block: "center", inline: "nearest" });
  }, [parts, matches, current, page]);
  return <div ref={holder} className="pdf-reader-text" style={{ "--total-scale-factor": view.scale } as React.CSSProperties} />;
}

export default function PdfReader() {
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const job = useRef<AbortController | null>(null);
  const texts = useRef(new Map<number, string>());
  const [source, setSource] = useState<Source | null>(null);
  const opened = useRef<OpenPdf | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [typed, setTyped] = useState("1");
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState<ZoomSetting>({ mode: "width" });
  const [scale, setScale] = useState(1);
  const [panel, setPanel] = useState<Panel>(null);
  const [full, setFull] = useState(false);
  const [canFull, setCanFull] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [noText, setNoText] = useState(false);
  const [searching, setSearching] = useState(false);
  const [at, setAt] = useState(0);

  useEffect(() => {
    setCanFull(document.fullscreenEnabled);
    const change = () => setFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      job.current?.abort();
      opened.current?.close();
    };
  }, []);
  useEffect(() => { if (source) heading.current?.focus(); }, [source]);

  function go(next: number) {
    if (!source) return;
    const value = Math.max(1, Math.min(source.opened.pageCount, next));
    setPage(value);
    setTyped(String(value));
    root.current?.querySelector('[aria-label="Scrollable PDF page"]')?.scrollTo({ top: 0 });
  }

  async function openFile(getFile: () => File | Promise<File>) {
    job.current?.abort();
    const controller = job.current = new AbortController();
    setError(""); setOpening(true); setStatus("Opening your PDF.");
    let next: OpenPdf | undefined;
    try {
      const file = await getFile();
      next = await openPdfFile(file, controller.signal);
      const [outline, { info }] = await Promise.all([readOutline(next.document).catch(() => []), next.document.getMetadata().catch(() => ({ info: {} }))]);
      controller.signal.throwIfAborted();
      opened.current?.close();
      opened.current = next;
      texts.current.clear();
      const text = (key: string) => { const value = (info as Record<string, unknown>)[key]; return typeof value === "string" ? value.trim() : ""; };
      setSource({ file, opened: next, outline, title: text("Title"), author: text("Author") });
      setPage(1); setTyped("1"); setRotation(0); setMatches(null); setQuery(""); setFilter(""); setPanel(null); setNoText(false);
      setStatus(`Opened. ${count(next.pageCount, "page")}.`);
    } catch (problem) {
      next?.close();
      if (isAbort(problem) || controller.signal.aborted) return;
      setStatus("");
      setError(pdfErrorMessage(problem));
    }
    if (job.current === controller) setOpening(false);
  }

  async function search() {
    if (!source || !query.trim()) { setMatches(null); return; }
    job.current?.abort();
    const controller = job.current = new AbortController();
    setSearching(true); setMatches(null); setNoText(false);
    const found: Match[] = [];
    let letters = 0;
    try {
      for (let number = 1; number <= source.opened.pageCount && found.length < MAX_MATCHES; number += 1) {
        let text = texts.current.get(number);
        if (text === undefined) {
          text = (await pageStrings(source.opened.document, number)).join("");
          texts.current.set(number, text);
        }
        controller.signal.throwIfAborted();
        letters += text.trim().length;
        found.push(...findInPage(text, query, number));
      }
      setMatches(found);
      setNoText(!letters);
      // Starts from the page being read, not from the beginning.
      const first = Math.max(0, found.findIndex((match) => match.page >= page));
      setAt(first);
      if (found.length) go(found[first].page);
      setStatus(found.length ? `${count(found.length, "result")} found.` : "Nothing found.");
    } catch { /* A newer search replaced this one. */ }
    if (job.current === controller) setSearching(false);
  }
  function step(offset: number) {
    if (!matches?.length) return;
    const next = (at + offset + matches.length) % matches.length;
    setAt(next);
    go(matches[next].page);
    setStatus(`Result ${next + 1} of ${matches.length}, page ${matches[next].page}.`);
  }

  const drop = useFileDrop(!opening, ([file]) => { if (file) void openFile(() => file); });
  const picker = <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void openFile(() => file); }} />;
  if (!source) {
    return (
      <div className="space-y-4">
        {picker}
        <p role="status" className="sr-only">{status}</p>
        <FileEntry drop={drop} opening={opening} title="Choose a PDF to read" dropTitle="Drop to open this PDF" rejectedTitle="Only PDF files can be opened" button="Choose a PDF" limits="One file, up to 50 MB and 300 pages." privacy="Your PDF stays on your device." onChoose={() => input.current?.click()} onSample={() => void openFile(async () => (await (await import("@/features/pdf/samplePdfs")).createSamplePdfs())[0])} onCancel={() => { job.current?.abort(); setOpening(false); setStatus("Cancelled."); }} />
        <InlineError>{error}</InlineError>
      </div>
    );
  }

  const { outline } = source;
  const total = source.opened.pageCount;
  const current = matches?.[at] ?? null;
  const shownOutline = outline.filter((item) => item.title.toLowerCase().includes(filter.trim().toLowerCase()));
  const zoomBy = (factor: number) => setZoom({ mode: "custom", scale: Math.max(0.25, Math.min(5, scale * factor)) });
  const tab = (id: Exclude<Panel, null>, label: string, Icon: typeof Search) => (
    <button type="button" aria-pressed={panel === id} aria-label={label} title={label} className={cn(editorButton, pressed)} onClick={() => { setPanel(panel === id ? null : id); if (id === "search") window.setTimeout(() => document.getElementById("reader-search")?.focus()); }}><Icon aria-hidden className="size-4" /></button>
  );
  return (
    <div className="space-y-3">
      {picker}
      <p role="status" className="sr-only">{status}</p>
      <div className="flex flex-wrap items-center gap-2">
        <h2 ref={heading} tabIndex={-1} className="min-w-0 flex-1 basis-48 break-words text-base font-bold text-[var(--color-text-primary)] outline-none"><bdi>{source.file.name}</bdi></h2>
        <Button size="sm" variant="secondary" leftIcon={<Download aria-hidden className="size-4" />} onClick={() => downloadBlobFile({ blob: source.file, filename: source.file.name })}>Download</Button>
        <Button size="sm" variant="secondary" onClick={() => input.current?.click()}>Open another PDF</Button>
      </div>
      <InlineError>{error}</InlineError>
      <div
        ref={root}
        role="group" aria-label="PDF reader"
        className={cn("flex min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-base)]", full ? "h-dvh rounded-none" : "h-[min(56rem,calc(100dvh-7rem))] min-h-96")}
        onKeyDown={(event) => {
          const typing = (event.target as HTMLElement).matches("input, textarea, select");
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") { event.preventDefault(); setPanel("search"); window.setTimeout(() => document.getElementById("reader-search")?.focus()); return; }
          if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
          const moves: Record<string, number> = { PageDown: page + 1, PageUp: page - 1, ArrowRight: page + 1, ArrowLeft: page - 1, Home: 1, End: total };
          if (event.key in moves) { event.preventDefault(); go(moves[event.key]); }
          else if (event.key === "+" || event.key === "=") zoomBy(1.25);
          else if (event.key === "-") zoomBy(0.8);
        }}
      >
        <div role="toolbar" aria-label="Reading tools" className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-[var(--color-border-default)] p-1.5">
          <div role="group" aria-label="Panels" className="flex gap-1">{tab("pages", "Page pictures", LayoutGrid)}{outline.length ? tab("contents", "Contents", ListTree) : null}{tab("search", "Search", Search)}{tab("info", "About this PDF", Info)}</div>
          <form className="flex items-center gap-1" onSubmit={(event) => { event.preventDefault(); const value = Number(typed); if (Number.isInteger(value)) go(value); else setTyped(String(page)); }}>
            <button type="button" aria-label="Previous page" className={editorButton} disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft aria-hidden className="size-4" /></button>
            <label className="flex items-center gap-1 text-sm font-semibold"><span className="sr-only">Page</span><input inputMode="numeric" value={typed} onChange={(event) => setTyped(event.target.value)} onBlur={() => setTyped(String(page))} className="min-h-11 w-14 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-1 text-center text-base" /> of {total}</label>
            <button type="button" aria-label="Next page" className={editorButton} disabled={page >= total} onClick={() => go(page + 1)}><ChevronRight aria-hidden className="size-4" /></button>
          </form>
          <div role="group" aria-label="Zoom" className="flex flex-wrap items-center gap-1">
            <button type="button" aria-label="Zoom out" className={editorButton} disabled={scale <= 0.26} onClick={() => zoomBy(0.8)}><Minus aria-hidden className="size-4" /></button>
            <span className="min-w-11 text-center text-sm font-semibold">{Math.round(scale * 100)}%</span>
            <button type="button" aria-label="Zoom in" className={editorButton} disabled={scale >= 4.99} onClick={() => zoomBy(1.25)}><Plus aria-hidden className="size-4" /></button>
            <button type="button" aria-pressed={zoom.mode === "width"} className={cn(editorButton, pressed)} onClick={() => setZoom({ mode: "width" })}>Fit width</button>
            <button type="button" aria-pressed={zoom.mode === "page"} className={cn(editorButton, pressed)} onClick={() => setZoom({ mode: "page" })}>Fit page</button>
            <button type="button" aria-label="Turn the page" title="Turn the page" className={editorButton} onClick={() => setRotation((rotation + 90) % 360)}><RotateCw aria-hidden className="size-4" /></button>
            {canFull ? <button type="button" aria-label={full ? "Leave full screen" : "Full screen"} title={full ? "Leave full screen" : "Full screen"} className={editorButton} onClick={() => void (full ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(() => {})}>{full ? <Minimize aria-hidden className="size-4" /> : <Maximize aria-hidden className="size-4" />}</button> : null}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {panel ? (
            <aside aria-label={{ pages: "Page pictures", contents: "Contents", search: "Search", info: "About this PDF" }[panel]} className="flex max-h-[45%] w-full shrink-0 flex-col border-b border-[var(--color-border-default)] md:max-h-none md:w-72 md:border-b-0 md:border-r">
              <div className="flex items-center justify-between gap-2 px-3 pt-1"><h3 className={labelText}>{{ pages: "Pages", contents: "Contents", search: "Search", info: "About this PDF" }[panel]}</h3><button type="button" aria-label="Close panel" className={cn(editorButton, "border-transparent")} onClick={() => setPanel(null)}><X aria-hidden className="size-4" /></button></div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3 pt-1">
                {panel === "pages" ? (
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">{Array.from({ length: total }, (_, index) => index + 1).map((number) => (
                    <li key={number}><button type="button" aria-current={number === page ? "page" : undefined} className="w-full rounded-lg border-2 border-transparent p-1 text-sm font-semibold hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)] aria-[current=page]:border-[var(--color-primary)]" onClick={() => go(number)}><PageThumbnail document={source.opened.document} pageNumber={number} rotation={rotation} /><span className="sr-only">Page </span>{number}</button></li>
                  ))}</ul>
                ) : panel === "contents" ? (
                  <div className="space-y-2">
                    {outline.length > 8 ? <label className={labelText}>Find in contents<Input value={filter} onChange={(event) => setFilter(event.target.value)} /></label> : null}
                    <CopyButton size="sm" variant="secondary" getText={() => outline.map((item) => `${"  ".repeat(item.depth)}${item.title}${item.page ? ` (page ${item.page})` : ""}`).join("\n")}>Copy contents</CopyButton>
                    <ul>{shownOutline.map((item) => (
                      <li key={item.id} style={{ paddingInlineStart: filter ? 0 : `${Math.min(item.depth, 5) * 0.75}rem` }}>
                        {item.page ? <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-sm hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)]" onClick={() => go(item.page!)}><bdi className="min-w-0 break-words">{item.title}</bdi><span className="shrink-0 text-[var(--color-text-secondary)]"><span className="sr-only">page </span>{item.page}</span></button>
                          : item.url ? <p className="px-2 py-2 text-sm"><bdi>{item.title}</bdi><br /><a className="break-all text-xs underline" href={item.url} target="_blank" rel="noopener noreferrer nofollow">{item.url}<span className="sr-only"> (opens a new tab)</span></a></p>
                          : <p className="px-2 py-2 text-sm text-[var(--color-text-secondary)]"><bdi>{item.title}</bdi></p>}
                      </li>
                    ))}</ul>
                    {!shownOutline.length ? <p className={secondaryText}>Nothing matches.</p> : null}
                  </div>
                ) : panel === "search" ? (
                  <div className="space-y-2">
                    <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (matches && current && query === current.text) step(1); else void search(); }}>
                      <label className={cn(labelText, "min-w-0 flex-1")}>Words to find<Input id="reader-search" type="search" dir="auto" autoComplete="off" value={query} onChange={(event) => { setQuery(event.target.value); setMatches(null); }} /></label>
                      <Button type="submit" size="sm" loading={searching}>Find</Button>
                    </form>
                    {matches ? <p className={secondaryText}>{matches.length ? `${matches.length >= MAX_MATCHES ? `First ${MAX_MATCHES}` : matches.length} ${matches.length === 1 ? "result" : "results"}` : noText ? "This PDF has no text to search. It may be a scan." : "Nothing found."}</p> : null}
                    {noText ? <p className={secondaryText}><Link className="font-semibold underline" href="/tools/pdf-ocr">Read scanned PDFs</Link> can add text to a scan.</p> : null}
                    {matches && matches.length > 1 ? <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => step(-1)}>Previous</Button><Button size="sm" variant="secondary" onClick={() => step(1)}>Next</Button></div> : null}
                    <ol>{matches?.slice(0, 200).map((match, index) => (
                      <li key={index}><button type="button" aria-current={index === at ? "true" : undefined} className="w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)] aria-[current=true]:bg-[var(--color-primary-soft)]" onClick={() => { setAt(index); go(match.page); }}><span className="block text-xs font-semibold text-[var(--color-text-secondary)]">Page {match.page}</span><span dir="auto" className="block break-words">{match.before}<mark className="bg-[#ffe27a] text-[#121826]">{match.text}</mark>{match.after}</span></button></li>
                    ))}</ol>
                  </div>
                ) : (
                  <dl className="space-y-2 text-sm">{([["Title", source.title || "Not given"], ["Author", source.author || "Not given"], ["Pages", String(total)], ["File size", formatBytes(source.file.size)]] as const).map(([name, value]) => <div key={name}><dt className="font-semibold">{name}</dt><dd className="break-words text-[var(--color-text-secondary)]"><bdi>{value}</bdi></dd></div>)}
                    <div className="pt-2"><Link className="font-semibold underline" href="/tools/pdf-metadata">See or remove more details</Link></div></dl>
                )}
              </div>
            </aside>
          ) : null}
          <PageView document={source.opened.document} pageNumber={page} rotation={rotation} zoom={zoom} label={`Page ${page} of ${total}`} onSurface={(surface) => { if (surface) setScale(surface.scale); }}>
            {(view) => <TextOverPage key={page} document={source.opened.document} page={page} rotation={rotation} view={view} matches={matches ?? []} current={current} />}
          </PageView>
        </div>
      </div>
      <p className={secondaryText}>Need to change it? Use <Link className="font-semibold underline" href="/tools/pdf-page-organizer">PDF Studio</Link> to sign, write or move pages. See <Link className="font-semibold underline" href="/tools/pdf-center">all PDF tools</Link>.</p>
    </div>
  );
}
