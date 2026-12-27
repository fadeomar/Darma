"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { DOMPurify } from "dompurify";
import { Printer } from "lucide-react";
import { Button, InlineError, Select, Textarea } from "@/components/ui";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { Labelled, Notice, panel, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { cn } from "@/lib/cn";
import { FRAME_SANDBOX, prepareHtml, type Prepared, type PrintOptions } from "./prepareHtml";

const MAX_CHARACTERS = 2_000_000;
const EXAMPLE = `<h1>Meeting notes</h1>
<p>Paste your own HTML here, or open a file.</p>
<table border="1" cellpadding="6">
  <tr><th>Task</th><th>Who</th></tr>
  <tr><td>Book the room</td><td>Sam</td></tr>
</table>
<p dir="rtl">مرحبا، هذا نص بالعربية.</p>`;

export default function HtmlToPdf() {
  const input = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [source, setSource] = useState("");
  const [options, setOptions] = useState<PrintOptions>({ paper: "A4", landscape: false, margin: 15 });
  const [purify, setPurify] = useState<DOMPurify | null>(null);
  const [error, setError] = useState("");
  const [printed, setPrinted] = useState(false);
  const latest = useDeferredValue(source);

  useEffect(() => { import("dompurify").then(({ default: loaded }) => setPurify(() => loaded), () => setError("Part of this tool did not load. Check your connection and try again.")); }, []);
  const { page, failed } = useMemo((): { page: Prepared | null; failed: boolean } => {
    if (!purify || !latest.trim()) return { page: null, failed: false };
    // Without safe cleaning there is no preview at all.
    try { return { page: prepareHtml(latest, purify, options), failed: false }; } catch { return { page: null, failed: true }; }
  }, [latest, options, purify]);

  async function openFile(file: File) {
    setError(""); setPrinted(false);
    if (file.size > MAX_CHARACTERS * 2 || !/\.(html?|xhtml|txt)$/i.test(file.name)) { setError("Choose an HTML file up to 4 MB."); return; }
    setSource((await file.text()).slice(0, MAX_CHARACTERS));
  }
  const drop = useFileDrop(true, ([file]) => { if (file) void openFile(file); }, "text/");

  function print() {
    const view = frame.current?.contentWindow;
    if (!view) return;
    setError("");
    try {
      view.focus();
      view.print();
      setPrinted(true);
    } catch { setError("Your browser did not open its print window. Try another browser, such as Chrome, Edge or Firefox."); }
  }
  const set = (change: Partial<PrintOptions>) => setOptions({ ...options, ...change });

  return (
    <div className="space-y-4">
      <input ref={input} type="file" accept=".html,.htm,text/html" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void openFile(file); }} />
      <section aria-label="Your HTML" data-drop-state={drop} className={cn(panel, "space-y-4", drop === "ready" && "border-[var(--color-primary)] bg-[var(--color-primary-soft)]")}>
        <Labelled id="html-source" label="HTML" help="Paste code or open a file. A web address will not work, because browsers do not let one site read another.">
          <Textarea id="html-source" dir="ltr" rows={10} spellCheck={false} maxLength={MAX_CHARACTERS} className="font-mono text-sm" value={source} aria-describedby="html-source-help" onChange={(event) => { setSource(event.target.value); setPrinted(false); }} />
        </Labelled>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => input.current?.click()}>Open an HTML file</Button>
          {!source ? <Button variant="secondary" onClick={() => setSource(EXAMPLE)}>Try an example</Button> : <Button variant="secondary" onClick={() => { setSource(""); setPrinted(false); }}>Clear</Button>}
        </div>
        <div className={settingsGrid}>
          <Labelled id="html-paper" label="Page size"><Select id="html-paper" value={options.paper} onChange={(event) => set({ paper: event.target.value as PrintOptions["paper"] })}><option value="A4">A4</option><option value="A5">A5</option><option value="Letter">US Letter</option></Select></Labelled>
          <Labelled id="html-turn" label="Direction"><Select id="html-turn" value={options.landscape ? "wide" : "tall"} onChange={(event) => set({ landscape: event.target.value === "wide" })}><option value="tall">Upright (portrait)</option><option value="wide">Sideways (landscape)</option></Select></Labelled>
          <Labelled id="html-margin" label="Margin"><Select id="html-margin" value={options.margin} onChange={(event) => set({ margin: Number(event.target.value) })}><option value={0}>None</option><option value={10}>Small</option><option value={15}>Normal</option><option value={25}>Large</option></Select></Labelled>
        </div>
      </section>
      <InlineError>{failed ? "This browser cannot clean HTML safely, so we do not show it. Try an up-to-date browser." : error}</InlineError>
      {page ? (
        <section aria-labelledby="html-preview" className={cn(panel, "space-y-4")}>
          <h2 id="html-preview" className="text-xl font-bold text-[var(--color-text-primary)]">Preview</h2>
          {page.removed.outside ? <Notice>We left out pictures, fonts or styles that would load from the internet. Pictures stored inside the HTML still work.</Notice> : null}
          {page.removed.scripts ? <p className={secondaryText}>Scripts were removed, so anything they add to the page is missing.</p> : null}
          {page.empty ? <p className="font-semibold text-[var(--color-text-primary)]">Nothing is left to print.</p> : null}
          <iframe ref={frame} title="Preview of your HTML" sandbox={FRAME_SANDBOX} referrerPolicy="no-referrer" srcDoc={page.html}
            // Links stay in the PDF, but must not open inside the preview.
            onLoad={(event) => event.currentTarget.contentDocument?.addEventListener("click", (click) => click.preventDefault(), true)}
            className="h-[min(36rem,70dvh)] w-full rounded-lg border border-[var(--color-border-default)] bg-white" />
          <div className="space-y-2">
            <Button size="lg" disabled={page.empty} leftIcon={<Printer aria-hidden className="size-5" />} onClick={print}>Print or save as PDF</Button>
            <p role="status" className={secondaryText}>{printed ? "In the print window, choose Save as PDF as the printer, then save. To remove the date and address from the edges, turn off Headers and footers." : "Your browser's print window opens. Choose Save as PDF there."}</p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
