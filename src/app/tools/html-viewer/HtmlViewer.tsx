"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Check, Copy, Download, Eraser, Maximize2, Minimize2, Play, Redo2, RefreshCw, Shapes, Undo2, Upload, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { cn } from "@/lib/cn";
import { readDraft, saveDraft } from "./draft";
import { getExample, HTML_EXAMPLES, TRY_EXAMPLE_EVENT, type HtmlExample } from "./examples";
import type { HtmlEditorHandle } from "./HtmlEditor";
import { buildDownload, decodeHtml, downloadName, htmlFileProblem, MAX_HTML_BYTES } from "./htmlFile";
import { inspectHtml, type HtmlNeeds } from "./inspectHtml";
import { buildPreviewDocument, previewSandbox, SAFE_PREVIEW, type PreviewPermissions } from "./previewDocument";
import { useFileDrop } from "./useFileDrop";
import { useFullscreen } from "./useFullscreen";

const HtmlEditor = dynamic(() => import("./HtmlEditor"), {
  ssr: false,
  loading: () => <p className="p-4 text-sm text-[var(--color-text-secondary)]">Loading the editor…</p>,
});

const NO_NEEDS: HtmlNeeds = { scripts: false, web: false, local: false };
const PREVIEW_DELAY = 400;
const EMPTY = "Add some HTML first. Paste it, upload a file or choose a sample.";

type Shown = { source: string; permissions: PreviewPermissions; needs: HtmlNeeds; run: number };
type Notice = { text: string; error?: boolean };
type Replacement = { source: string; fileName: string | null; message: string; showPreview: boolean; focusPreview?: boolean };

const panelClass = "flex min-h-0 min-w-0 flex-col overflow-hidden border border-[var(--color-border-default)] bg-[var(--color-surface-base)]";
const barClass = "flex flex-wrap items-center gap-1 border-b border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] px-2 py-1.5";
const barButton = "min-h-11 px-2.5";
const icon = "h-4 w-4";

export default function HtmlViewer() {
  const [source, setSource] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  /** The last text that also exists somewhere else, such as a sample or a download. */
  const [safeCopy, setSafeCopy] = useState("");
  const [permissions, setPermissions] = useState(SAFE_PREVIEW);
  const [shown, setShown] = useState<Shown>({ source: "", permissions: SAFE_PREVIEW, needs: NO_NEEDS, run: 0 });
  const [notice, setNotice] = useState<Notice>({ text: "" });
  const [view, setView] = useState<"code" | "preview">("code");
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [waiting, setWaiting] = useState<Replacement | null>(null);
  const [copied, setCopied] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);

  const editor = useRef<HtmlEditorHandle | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const samplesButton = useRef<HTMLButtonElement>(null);
  const previewPanel = useRef<HTMLElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  const [fullscreen, toggleFullscreen] = useFullscreen(previewPanel, fullscreenButton);

  const isEmpty = !source.trim();
  const tooLarge = source.length > MAX_HTML_BYTES;
  const outdated = source !== shown.source;
  const problem = tooLarge ? "This code is over the 5 MB limit, so the preview has stopped updating." : notice.error ? notice.text : "";

  const say = (text: string) => setNotice({ text });
  const warn = (text: string) => setNotice({ text, error: true });

  const show = useCallback((nextSource: string, nextPermissions: PreviewPermissions) => {
    if (nextSource.length > MAX_HTML_BYTES) return;
    setShown((current) => ({ source: nextSource, permissions: nextPermissions, needs: inspectHtml(nextSource), run: current.run + 1 }));
  }, []);

  // While scripts are on, half-typed code could start an endless loop, so updates wait for Run.
  useEffect(() => {
    if (source === shown.source || permissions.scripts) return;
    const timer = window.setTimeout(() => show(source, permissions), PREVIEW_DELAY);
    return () => window.clearTimeout(timer);
  }, [source, shown.source, permissions, show]);

  const restored = useRef(false);
  useEffect(() => {
    if (!restored.current) return;
    const timer = window.setTimeout(() => saveDraft({ source, fileName }), PREVIEW_DELAY);
    return () => window.clearTimeout(timer);
  }, [source, fileName]);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const draft = readDraft();
    if (!draft) return;
    setSource(draft.source);
    setFileName(draft.fileName);
    setNotice({ text: "We brought back the HTML you had open in this tab. JavaScript is off." });
  }, []);

  function replaceNow(next: Replacement) {
    setSource(next.source);
    setFileName(next.fileName);
    setSafeCopy(next.source);
    // A new page never inherits what was allowed for the last one.
    setPermissions(SAFE_PREVIEW);
    show(next.source, SAFE_PREVIEW);
    setSamplesOpen(false);
    setView(next.showPreview ? "preview" : "code");
    say(next.message);
    if (next.focusPreview) setFocusRequest((value) => value + 1);
  }

  function replace(next: Replacement) {
    if (!isEmpty && source !== safeCopy) setWaiting(next);
    else replaceNow(next);
  }

  function loadExample(example: HtmlExample, focusPreview = false) {
    replace({
      source: example.html,
      fileName: null,
      message: example.id === "button"
        ? "Loaded the sample “Interactive button”. Turn on “Run JavaScript” above the preview to make it work."
        : `Loaded the sample “${example.title}”. Edit the code to see it change.`,
      showPreview: true,
      focusPreview,
    });
  }

  // Runs after any dialog has closed and given focus back.
  useEffect(() => {
    if (!focusRequest) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    previewPanel.current?.focus({ preventScroll: true });
    document.getElementById("tool-workspace")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }, [focusRequest]);

  const latestLoad = useRef(loadExample);
  useEffect(() => { latestLoad.current = loadExample; });
  useEffect(() => {
    const onTry = (event: Event) => {
      const example = getExample((event as CustomEvent).detail);
      if (example) latestLoad.current(example, true);
    };
    window.addEventListener(TRY_EXAMPLE_EVENT, onTry);
    return () => window.removeEventListener(TRY_EXAMPLE_EVENT, onTry);
  }, []);

  async function openFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    const problem = htmlFileProblem(file);
    if (problem) return warn(problem);
    let text: string | null;
    try {
      text = decodeHtml(new Uint8Array(await file.arrayBuffer()));
    } catch {
      return warn(`We could not read “${file.name}”. Check that the file still exists and try again.`);
    }
    if (text === null) return warn(`“${file.name}” does not contain text we can read. It may be a different kind of file with an HTML name.`);
    replace({
      source: text,
      fileName: file.name,
      message: files.length > 1 ? `Opened “${file.name}”. Only one file can be open at a time.` : `Opened “${file.name}”.`,
      showPreview: true,
    });
  }
  const dragging = useFileDrop((files) => void openFiles(files));

  function allow(change: Partial<PreviewPermissions>) {
    const next = { ...permissions, ...change };
    setPermissions(next);
    if (next.scripts) saveDraft({ source, fileName });
    show(source, next);
  }

  function runPreview() {
    if (isEmpty) return say(EMPTY);
    if (permissions.scripts) saveDraft({ source, fileName });
    show(source, permissions);
    say(permissions.scripts ? "Ran the page again with your latest code." : "Preview refreshed.");
  }

  async function format() {
    if (isEmpty) return say(EMPTY);
    const before = source;
    const after = await editor.current?.format();
    if (after == null) return warn("Formatting is not ready yet. Wait a moment and try again.");
    say(after === before ? "The code is already tidy." : "Code formatted. Choose Undo to go back.");
  }

  async function copy() {
    if (isEmpty) return say(EMPTY);
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      say("HTML copied.");
    } catch {
      warn("Your browser blocked copying. Select the code in the editor and copy it from there.");
    }
  }

  function download() {
    if (isEmpty) return say(EMPTY);
    const { text, wrapped } = buildDownload(source);
    const url = URL.createObjectURL(new Blob([text], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = downloadName(fileName);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setSafeCopy(source);
    say(wrapped
      ? `Downloading “${link.download}”. We put the basic page tags around your code so it opens on its own.`
      : `Downloading “${link.download}”.`);
  }

  function clear() {
    if (isEmpty) return say("The editor is already empty.");
    replace({ source: "", fileName: null, message: "Editor cleared. Choose Undo to bring the code back.", showPreview: false });
  }

  const frame = useMemo(() => buildPreviewDocument(shown.source, shown.permissions), [shown]);
  const needsScripts = shown.needs.scripts && !permissions.scripts;
  const needsWeb = shown.needs.web && !permissions.web;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button leftIcon={<Upload className={icon} aria-hidden />} onClick={() => fileInput.current?.click()}>Upload HTML</Button>
        <input
          ref={fileInput}
          type="file"
          accept=".html,.htm,text/html"
          hidden
          aria-label="Upload an HTML file"
          onChange={(event) => {
            void openFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
        <Button
          ref={samplesButton}
          variant="secondary"
          leftIcon={<Shapes className={icon} aria-hidden />}
          aria-expanded={samplesOpen}
          aria-controls="html-viewer-samples"
          onClick={() => setSamplesOpen((open) => !open)}
        >
          Samples
        </Button>
        <div role="group" aria-label="Show" className="flex w-full gap-1 rounded-[var(--radius-md)] bg-[var(--color-control-track)] p-1 sm:ml-auto sm:w-auto lg:hidden">
          {(["code", "preview"] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={view === name}
              onClick={() => setView(name)}
              className={cn(
                "min-h-11 flex-1 rounded-[var(--radius-sm)] border px-5 text-sm font-bold focus-visible:shadow-[var(--focus-ring)]",
                view === name
                  ? "border-[var(--color-primary)] bg-[var(--color-surface-raised)] text-[var(--color-text-primary)]"
                  : "border-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-control-hover)]",
              )}
            >
              {name === "code" ? "Editor" : "Preview"}
            </button>
          ))}
        </div>
      </div>

      <div
        id="html-viewer-samples"
        hidden={!samplesOpen}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          setSamplesOpen(false);
          samplesButton.current?.focus();
        }}
      >
        <ul aria-label="Samples" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {HTML_EXAMPLES.map((example) => (
            <li key={example.id}>
              <button
                type="button"
                onClick={() => {
                  samplesButton.current?.focus();
                  loadExample(example);
                }}
                className="h-full min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] px-3 py-2 text-left hover:border-[var(--color-primary)] focus-visible:shadow-[var(--focus-ring)]"
              >
                <span className="block text-sm font-bold text-[var(--color-text-primary)]">{example.title}</span>
                <span className="block text-sm text-[var(--color-text-secondary)]">{example.description}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="min-h-6 text-sm leading-6 [overflow-wrap:anywhere]">
        <p role="status" className="text-[var(--color-text-secondary)]">
          {problem ? "" : notice.text || "Your HTML stays in this browser tab. It is not sent to Darma."}
        </p>
        <p role="alert" className="font-semibold text-[var(--color-danger-text)]">{problem}</p>
      </div>

      <div className={cn("grid h-[72svh] min-h-[26rem] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 lg:min-h-[34rem] lg:grid-cols-2", dragging && "rounded-[var(--radius-lg)] outline-dashed outline-2 outline-offset-4 outline-[var(--color-primary)]")}>
        <section aria-label="HTML editor" className={cn(panelClass, "rounded-[var(--radius-lg)]", view !== "code" && "max-lg:hidden")}>
          <div className={barClass}>
            <h2 className="mr-auto px-1.5 text-sm font-bold text-[var(--color-text-primary)]">HTML code</h2>
            <Button variant="ghost" size="icon" className="h-11 w-11" leftIcon={<Undo2 className={icon} aria-hidden />} title="Undo" onClick={() => editor.current?.undo()}>Undo</Button>
            <Button variant="ghost" size="icon" className="h-11 w-11" leftIcon={<Redo2 className={icon} aria-hidden />} title="Redo" onClick={() => editor.current?.redo()}>Redo</Button>
            <Button variant="ghost" className={barButton} leftIcon={<WandSparkles className={icon} aria-hidden />} onClick={() => void format()}>Format</Button>
            <Button variant="ghost" className={barButton} leftIcon={copied ? <Check className={icon} aria-hidden /> : <Copy className={icon} aria-hidden />} onClick={() => void copy()}>{copied ? "Copied" : "Copy"}</Button>
            <Button variant="ghost" className={barButton} leftIcon={<Download className={icon} aria-hidden />} onClick={download}>Download</Button>
            <Button variant="ghost" className={barButton} leftIcon={<Eraser className={icon} aria-hidden />} onClick={clear}>Clear</Button>
          </div>
          <div className="min-h-0 flex-1">
            <HtmlEditor
              handle={editor}
              value={source}
              onChange={setSource}
              onReplacedByPaste={() => {
                if (!permissions.scripts && !permissions.web) return;
                setPermissions(SAFE_PREVIEW);
                say("This looks like a new page, so JavaScript and web files are off again.");
              }}
            />
          </div>
          <p className="hidden border-t border-[var(--color-border-default)] px-3 py-2 text-xs leading-5 text-[var(--color-text-secondary)] sm:block">
            Ctrl+F finds text and Ctrl+H replaces it. To leave the editor with the keyboard, press Ctrl+M, then Tab. On a Mac, use Cmd+F, Cmd+Option+F and Ctrl+Shift+M.
          </p>
        </section>

        <section
          ref={previewPanel}
          tabIndex={-1}
          aria-label={fullscreen ? "Full screen preview" : "Preview"}
          className={cn(
            panelClass,
            "focus:outline-none",
            fullscreen
              ? "fixed inset-0 z-[9999] m-0 h-dvh max-h-none w-screen max-w-none border-0 p-0"
              : cn("rounded-[var(--radius-lg)] focus-visible:shadow-[var(--focus-ring)]", view !== "preview" && "max-lg:hidden"),
          )}
        >
          <div className={barClass}>
            <h2 className="mr-auto px-1.5 text-sm font-bold text-[var(--color-text-primary)]">Preview</h2>
            <Button
              variant={permissions.scripts && outdated ? "primary" : "ghost"}
              className={barButton}
              leftIcon={permissions.scripts ? <Play className={icon} aria-hidden /> : <RefreshCw className={icon} aria-hidden />}
              onClick={runPreview}
            >
              {permissions.scripts ? "Run" : "Refresh"}
            </Button>
            <Button
              ref={fullscreenButton}
              variant={fullscreen ? "secondary" : "ghost"}
              className={barButton}
              leftIcon={fullscreen ? <Minimize2 className={icon} aria-hidden /> : <Maximize2 className={icon} aria-hidden />}
              onClick={toggleFullscreen}
            >
              {fullscreen ? "Exit full screen" : "Full screen"}
            </Button>
          </div>

          <div className="border-b border-[var(--color-border-default)] px-3 py-1">
            <div className="flex flex-wrap gap-x-5">
              <Permission checked={permissions.scripts} onChange={(scripts) => allow({ scripts })}>Run JavaScript</Permission>
              <Permission checked={permissions.web} onChange={(web) => allow({ web })}>Load files from the web</Permission>
            </div>
            <div role="status" className="text-sm leading-5 text-[var(--color-text-secondary)]">
              {permissions.scripts && outdated ? <p className="pb-2 font-semibold text-[var(--color-text-primary)]">You changed the code. Choose Run to update the preview.</p> : null}
              {needsScripts ? <p className="pb-2">This page uses JavaScript, which is off. Turn it on only if you trust the code.</p> : null}
              {needsWeb ? <p className="pb-2">Some images, styles or scripts are on other websites and are not loaded. If you load them, those websites can see your IP address.</p> : null}
              {shown.needs.local ? <p className="pb-2">Some files this page links to are missing. A single HTML file cannot reach images or styles saved next to it.</p> : null}
            </div>
          </div>

          <div className="relative min-h-0 flex-1 bg-white">
            {shown.source.trim() ? (
              <iframe
                // A new frame each time, so a stuck page is thrown away and not reused.
                key={shown.run}
                title="Preview of your HTML"
                sandbox={previewSandbox(shown.permissions)}
                referrerPolicy="no-referrer"
                srcDoc={frame}
                className={cn("h-full w-full border-0", dragging && "pointer-events-none")}
              />
            ) : (
              <div className="grid h-full place-content-center justify-items-center gap-3 bg-[var(--color-surface-base)] p-6 text-center">
                <p className="text-base font-bold text-[var(--color-text-primary)]">Your page will appear here</p>
                <p className="max-w-xs text-sm leading-6 text-[var(--color-text-secondary)]">Paste HTML in the editor, upload a file or start with a sample.</p>
                <Button variant="secondary" onClick={() => { previewPanel.current?.focus(); loadExample(HTML_EXAMPLES[0]); }}>Load a sample</Button>
              </div>
            )}
          </div>
        </section>
      </div>

      {waiting ? (
        <ModalDialog
          aria-labelledby="html-viewer-replace-title"
          aria-describedby="html-viewer-replace-text"
          onDismiss={() => setWaiting(null)}
          initialFocus="[data-autofocus]"
          className="fixed inset-0 m-auto h-fit max-h-[90dvh] w-[min(28rem,calc(100vw-1.5rem))] overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-base)] p-5 text-[var(--color-text-primary)] backdrop:bg-black/45"
        >
          <h2 id="html-viewer-replace-title" className="text-lg font-bold">{waiting.source ? "Replace your code?" : "Clear your code?"}</h2>
          <p id="html-viewer-replace-text" className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
            You have not downloaded the HTML in the editor. {waiting.source ? "Opening something else will replace it." : "Clearing will remove it."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button data-autofocus variant="secondary" onClick={() => setWaiting(null)}>Keep my code</Button>
            <Button variant="danger" onClick={() => { setWaiting(null); replaceNow(waiting); }}>{waiting.source ? "Replace it" : "Clear it"}</Button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}

function Permission({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: string }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-[var(--color-text-primary)]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-5 accent-[var(--color-primary)] focus-visible:shadow-[var(--focus-ring)]"
      />
      {children}
    </label>
  );
}
