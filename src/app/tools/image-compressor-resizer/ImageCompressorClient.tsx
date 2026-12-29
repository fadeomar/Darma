"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Archive, CircleAlert, Download, FilePlus2, Loader2, Replace, RotateCcw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { checkerboard, previewHeight } from "./Compare";
import { focusSelf } from "./fields";
import { DEFAULT_NAMING, outputFilename, zipFilename, type Naming } from "./filenameUtils";
import { describeChange, formatBytes, formatLabel, limitLabel } from "./formatUtils";
import { CancelledError, canSaveWebp, openImage, processImage, releaseOutput, releaseSource } from "./imageProcessing";
import { BatchList, SingleResult } from "./results";
import { LEVELS, MAX_FILES, describeSettings, planSize, resolveFormat, sameOutput, settingsForGoal, validateSettings } from "./settings";
import { SettingsPanel, presetLabel } from "./SettingsPanel";
import { StartScreen } from "./StartScreen";
import type { Goal, ImageItem, OutputImage, Settings } from "./types";
import { buildZip, loadZip, saveFile } from "./zipUtils";

type Work = { kind: "reading" | "processing"; current: number; total: number; name: string } | { kind: "zipping" };
type Problem = { id: number; name: string; reason: string };

const isDone = (item: ImageItem): item is ImageItem & { output: OutputImage } => Boolean(item.output);
const count = (total: number) => `${total} image${total === 1 ? "" : "s"}`;
const reasonOf = (error: unknown) => (error instanceof Error && error.message ? error.message : "Something went wrong with this picture. Try it again.");
const hasFiles = (event: DragEvent) => Boolean(event.dataTransfer?.types.includes("Files"));

const cardClass =
  "min-w-0 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] p-4 shadow-[var(--shadow-card)] sm:p-5";

function qualityFact({ format, limitOn, quality }: Settings): string[] {
  if (format === "image/png" || limitOn) return [];
  return [LEVELS.find((level) => level.quality === quality)?.label.toLowerCase() ?? `${quality}% quality`];
}

function actionLabel(settings: Settings, total: number): string {
  const what = total === 1 ? "image" : count(total);
  if (settings.goal === "limit") return `Get ${total === 1 ? "it" : count(total)} under ${Number(settings.limitKB) > 0 ? limitLabel(settings.limitKB) : "the limit"}`;
  if (settings.goal === "platform") return `Resize ${what}`;
  if (settings.goal === "convert" && settings.format !== "auto" && settings.format !== "original") return `Convert ${what} to ${formatLabel(settings.format)}`;
  return `Make ${what} smaller`;
}

export default function ImageCompressorClient() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [settings, setSettings] = useState<Settings>(() => settingsForGoal("smaller"));
  const [naming, setNaming] = useState<Naming>(DEFAULT_NAMING);
  const [work, setWork] = useState<Work | null>(null);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [webp, setWebp] = useState(true);

  const itemsRef = useRef<ImageItem[]>([]);
  /** Set while files are opened, processed or zipped. A ref, so a fast second click cannot start twice. */
  const jobRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const problemId = useRef(0);
  const focusHeading = useRef(false);

  const update = useCallback((change: (items: ImageItem[]) => ImageItem[]) => {
    itemsRef.current = change(itemsRef.current);
    setItems(itemsRef.current);
  }, []);
  const updateItem = useCallback((id: string, change: Partial<ImageItem>) => {
    update((all) => all.map((item) => (item.source.id === id ? { ...item, ...change } : item)));
  }, [update]);
  const report = useCallback((found: Array<Omit<Problem, "id">>) => {
    if (found.length) setProblems((all) => [...all, ...found.map((problem) => ({ ...problem, id: ++problemId.current }))]);
  }, []);
  const releaseAll = useCallback(() => {
    for (const item of itemsRef.current) {
      releaseSource(item.source);
      releaseOutput(item.output);
    }
    itemsRef.current = [];
  }, []);

  const addFiles = useCallback(async (files: File[], replace = false) => {
    if (!files.length) return;
    if (jobRef.current) {
      setStatus("Wait for the current work to finish, then add more images.");
      return;
    }
    const job = new AbortController();
    jobRef.current = job;
    setProblems([]);
    if (replace) {
      releaseAll();
      setItems([]);
      setSelected(new Set());
      setOpenId(null);
    }
    const wasEmpty = !itemsRef.current.length;
    const room = MAX_FILES - itemsRef.current.length;
    const accepted = files.slice(0, room);
    const left = files.slice(room);
    const found: Array<Omit<Problem, "id">> = left.map((file) => ({ name: file.name, reason: `Not added. You can work on ${MAX_FILES} images at a time.` }));
    let added = 0;
    setStatus(`Opening ${count(accepted.length)}.`);
    // One at a time, so that many large photos are not held in memory together.
    for (const [index, file] of accepted.entries()) {
      setWork({ kind: "reading", current: index + 1, total: accepted.length, name: file.name });
      try {
        const source = await openImage(file);
        if (job.signal.aborted) {
          releaseSource(source);
          return;
        }
        added++;
        update((all) => [...all, { source, status: "ready" }]);
      } catch (error) {
        if (job.signal.aborted) return;
        found.push({ name: file.name, reason: reasonOf(error) });
      }
    }
    jobRef.current = null;
    setWork(null);
    report(found);
    if (itemsRef.current.length > 1) void loadZip().catch(() => undefined);
    setStatus(`${count(added)} added.${found.length ? ` ${found.length} could not be added.` : ""}`);
    if (added && wasEmpty) focusHeading.current = true;
  }, [releaseAll, report, update]);

  useEffect(() => {
    void canSaveWebp().then(setWebp);
    // Keeps files and choices made before the scripts were ready.
    const chosen = document.querySelector<HTMLInputElement>('input[name="image-goal"]:checked')?.value as Goal | undefined;
    if (chosen && chosen !== "smaller") setSettings(settingsForGoal(chosen));
    const early = Array.from(inputRef.current?.files ?? []);
    if (early.length) void addFiles(early);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once
  }, []);

  useEffect(() => () => {
    jobRef.current?.abort();
    jobRef.current = null;
    releaseAll();
  }, [releaseAll]);

  // Dropping a file beside the box would otherwise open it and lose the work on this page.
  useEffect(() => {
    const over = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      void addFiles(Array.from(event.dataTransfer?.files ?? []));
    };
    const paste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []).filter((file) => file.type.startsWith("image/"));
      if (!files.length) return;
      event.preventDefault();
      void addFiles(files);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    document.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      document.removeEventListener("paste", paste);
    };
  }, [addFiles]);

  useEffect(() => {
    if (!focusHeading.current || !headingRef.current) return;
    focusHeading.current = false;
    headingRef.current.focus({ preventScroll: true });
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    headingRef.current.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  });

  const errors = validateSettings(settings);
  const busy = Boolean(work);
  const pending = items.filter((item) => !item.output || !sameOutput(item.output.settings, settings));
  const targets = pending.length ? pending : items;
  const action = actionLabel(settings, targets.length || 1);

  async function run(next: Settings = settings) {
    if (jobRef.current || !itemsRef.current.length) return;
    if (Object.keys(validateSettings(next)).length) {
      setShowErrors(true);
      setStatus("Check the settings. Some values are missing or not possible.");
      const limitHidden = next.goal !== "limit" && next.limitOn && validateSettings(next).limitKB;
      const sizeHidden = next.goal !== "platform" && next.goal !== "batch" && next.resize !== "none";
      if (limitHidden || sizeHidden) setAdvancedOpen(true);
      requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    const job = new AbortController();
    jobRef.current = job;
    setShowErrors(false);
    const outdated = itemsRef.current.filter((item) => !item.output || !sameOutput(item.output.settings, next));
    const queue = outdated.length ? outdated : itemsRef.current;
    const done: ImageItem[] = [];
    let failed = 0;

    for (const [index, item] of queue.entries()) {
      const { source } = item;
      setWork({ kind: "processing", current: index + 1, total: queue.length, name: source.name });
      setStatus(`Working on ${index + 1} of ${queue.length}: ${source.name}`);
      updateItem(source.id, { status: "processing", error: undefined });
      try {
        const output = await processImage(source, next, job.signal);
        if (job.signal.aborted) {
          releaseOutput(output);
          throw new CancelledError();
        }
        releaseOutput(item.output);
        updateItem(source.id, { status: "done", output });
        done.push({ source, output, status: "done" });
      } catch (error) {
        // Unmounted or reset: the files are already released.
        if (jobRef.current !== job) return;
        if (error instanceof CancelledError) {
          updateItem(source.id, { status: item.output ? "done" : "ready" });
          break;
        }
        failed++;
        releaseOutput(item.output);
        updateItem(source.id, { status: "failed", output: undefined, error: reasonOf(error) });
      }
      // Lets the page draw progress and react to Cancel between pictures.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    jobRef.current = null;
    setWork(null);
    setSelected((all) => new Set([...all, ...done.map((item) => item.source.id)]));
    if (job.signal.aborted) {
      setStatus(`Stopped. ${count(done.length)} finished.`);
      return;
    }
    const before = done.reduce((sum, item) => sum + item.source.size, 0);
    const after = done.reduce((sum, item) => sum + item.output!.size, 0);
    setStatus(
      `Finished. ${done.length ? `${count(done.length)} ready to download, ${describeChange(before, after)}.` : ""}${failed ? ` ${count(failed)} did not work.` : ""}`,
    );
    // Moves to the result, unless the person has gone to another part of the page.
    // Safari focuses a wrapper of the button, not the button, so wrappers count as "still here".
    const active = document.activeElement;
    const workspace = panelRef.current?.parentElement;
    if (!active || !workspace || active.contains(workspace) || workspace.contains(active)) focusHeading.current = true;
  }

  function fix(change: Partial<Settings>) {
    const next = { ...settings, ...change };
    setSettings(next);
    void run(next);
  }

  function reset() {
    jobRef.current?.abort();
    jobRef.current = null;
    releaseAll();
    setItems([]);
    setWork(null);
    setProblems([]);
    setSelected(new Set());
    setOpenId(null);
    setShowErrors(false);
    setAdvancedOpen(false);
    setSettings(settingsForGoal(settings.goal));
    setStatus("Cleared. Add an image to start again.");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function remove(id: string) {
    const item = itemsRef.current.find(({ source }) => source.id === id);
    if (!item || jobRef.current) return;
    if (itemsRef.current.length === 1) return reset();
    releaseSource(item.source);
    releaseOutput(item.output);
    update((all) => all.filter(({ source }) => source.id !== id));
    setSelected((all) => new Set([...all].filter((other) => other !== id)));
    setStatus(`${item.source.name} removed.`);
    // The pressed button is gone, so keep the keyboard position in the list.
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  }

  const filename = (item: ImageItem) => (item.output ? outputFilename(item.source, item.output, naming) : item.source.name);

  function downloadOne(item: ImageItem) {
    if (!item.output) return;
    saveFile(item.output.blob, filename(item));
    setStatus(`${filename(item)} sent to your downloads.`);
  }

  async function downloadMany(chosen: ImageItem[]) {
    const files = chosen.filter(isDone);
    if (!files.length || jobRef.current) return;
    if (files.length === 1) return downloadOne(files[0]);
    const job = new AbortController();
    jobRef.current = job;
    setWork({ kind: "zipping" });
    setProblems([]);
    try {
      const zip = await buildZip(files.map((item) => ({ name: filename(item), blob: item.output.blob })));
      if (job.signal.aborted) return;
      saveFile(zip, zipFilename());
      setStatus(`ZIP with ${count(files.length)} sent to your downloads.`);
    } catch {
      if (job.signal.aborted) return;
      report([{ name: "ZIP file", reason: "It could not be made. Download the images one by one instead." }]);
    }
    if (jobRef.current === job) jobRef.current = null;
    setWork(null);
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    const replace = replaceRef.current;
    replaceRef.current = false;
    event.target.value = "";
    void addFiles(files, replace);
  }
  function pick(replace: boolean) {
    replaceRef.current = replace;
    inputRef.current?.click();
  }

  const problemList = problems.length ? (
    <section role="alert" className="rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-4 text-sm leading-6 text-[var(--color-danger-text)]">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold"><CircleAlert className="h-4 w-4 shrink-0" aria-hidden />{problems.length === 1 ? "There was a problem" : `There were ${problems.length} problems`}</h2>
        <button type="button" onClick={() => { setProblems([]); (headingRef.current ?? inputRef.current)?.focus(); }} className={cn("-m-2 grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-sm)]", focusSelf)}>
          <X className="h-4 w-4" aria-hidden /><span className="sr-only">Close this message</span>
        </button>
      </div>
      <ul className="mt-1 space-y-1">
        {problems.map((problem) => <li key={problem.id} className="[overflow-wrap:anywhere]"><bdi className="font-bold">{problem.name}</bdi>: {problem.reason}</li>)}
      </ul>
    </section>
  ) : null;
  const reading = work?.kind === "reading" ? `Opening ${work.current} of ${work.total}` : null;

  // The status line stays mounted, so screen readers hear changes between the two screens.
  const frame = (content: ReactNode) => (
    <div className="mx-auto max-w-6xl">
      <p role="status" className="sr-only">{status}</p>
      {problemList ? <div className="mb-4">{problemList}</div> : null}
      {content}
    </div>
  );

  if (!items.length) {
    return frame(
      <StartScreen goal={settings.goal} onGoal={(goal) => setSettings(settingsForGoal(goal))} dragging={dragging} reading={reading} onFiles={onPick} inputRef={inputRef} />,
    );
  }

  const single = items.length === 1 ? items[0] : null;
  const finished = items.filter(isDone);
  const chosen = finished.filter((item) => selected.has(item.source.id));
  const failedCount = items.filter((item) => item.status === "failed").length;
  const before = finished.reduce((sum, item) => sum + item.source.size, 0);
  const after = finished.reduce((sum, item) => sum + item.output.size, 0);
  const shared = { settings, action, webp, busy, onFix: fix, filename };
  const needsBackground = items.some(({ source }) => source.transparent && resolveFormat(settings, source, webp) === "image/jpeg");
  const progress = work && work.kind !== "zipping" ? work : null;

  return frame(
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <input ref={inputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={onPick} className="hidden" aria-hidden tabIndex={-1} />

      <section aria-labelledby="image-workspace" className={cn(cardClass, dragging && "outline-dashed outline-2 outline-[var(--color-primary)]")}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 ref={headingRef} id="image-workspace" tabIndex={-1} className="scroll-mt-28 rounded-[var(--radius-sm)] text-xl font-black tracking-[-0.02em] text-[var(--color-text-primary)] outline-none">
            {single ? (single.output ? "Your new image" : "Your image") : `Your images (${items.length})`}
          </h2>
          <div className="flex flex-wrap gap-1">
            {single ? <Button size="sm" variant="ghost" className="max-sm:px-2" disabled={busy} onClick={() => pick(true)} leftIcon={<Replace className="h-4 w-4" aria-hidden />}>Replace</Button> : null}
            <Button size="sm" variant="ghost" className="max-sm:px-2" disabled={busy || items.length >= MAX_FILES} onClick={() => pick(false)} leftIcon={<FilePlus2 className="h-4 w-4" aria-hidden />}>Add more</Button>
            <Button size="sm" variant="ghost" className="max-sm:px-2" disabled={busy} onClick={reset} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>{single ? "Start again" : "Clear all"}</Button>
          </div>
        </div>

        {single ? (
          isDone(single) ? (
            <SingleResult item={single} onDownload={() => downloadOne(single)} {...shared} />
          ) : (
            <Planned item={single} settings={settings} webp={webp} />
          )
        ) : (
          <div className="space-y-4">
            {finished.length ? (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-4">
                <p className="text-2xl font-black tracking-[-0.02em] text-[var(--color-text-primary)] first-letter:uppercase">{describeChange(before, after)}</p>
                <p className="mt-0.5 text-sm text-[var(--color-text-primary)]">
                  {formatBytes(before)} to <strong>{formatBytes(after)}</strong> for {count(finished.length)}.
                  {failedCount ? ` ${count(failedCount)} did not work. The reason is shown in the list.` : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={() => void downloadMany(finished)} disabled={busy} leftIcon={work?.kind === "zipping" ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <Archive className="h-4 w-4" aria-hidden />}>
                    {finished.length === 1 ? "Download 1 image" : "Download all as ZIP"}
                  </Button>
                  {finished.length > 1 && chosen.length < finished.length ? (
                    <Button variant="secondary" disabled={busy || !chosen.length} onClick={() => void downloadMany(chosen)} leftIcon={<Download className="h-4 w-4" aria-hidden />}>Download selected ({chosen.length})</Button>
                  ) : null}
                </div>
                {finished.length > 1 ? <p className="mt-2 text-xs leading-5 text-[var(--color-text-secondary)]">To download only some, untick the others in the list.</p> : null}
              </div>
            ) : null}
            <BatchList items={items} selected={selected} openId={openId} onOpen={setOpenId} onDownload={downloadOne} onRemove={remove}
              onSelect={(id, on) => setSelected((all) => { const next = new Set(all); if (on) next.add(id); else next.delete(id); return next; })} {...shared} />
          </div>
        )}
      </section>

      <section ref={panelRef} aria-labelledby="image-settings" className={cardClass}>
        <h2 id="image-settings" className="text-xl font-black tracking-[-0.02em] text-[var(--color-text-primary)]">Settings</h2>
        <SettingsPanel
          settings={settings} onSettings={setSettings} errors={showErrors ? errors : {}} naming={naming} onNaming={setNaming}
          webp={webp} busy={busy} needsBackground={needsBackground} advancedOpen={advancedOpen} onAdvancedOpen={setAdvancedOpen}
        />
        <div className="mt-5 border-t border-[var(--color-border-subtle)] pt-4">
          {progress ? (
            <div className="mb-3">
              <p className="text-sm font-semibold text-[var(--color-text-primary)] [overflow-wrap:anywhere]">
                {progress.kind === "reading" ? "Opening" : "Working on"} {progress.current} of {progress.total}: <bdi>{progress.name}</bdi>
              </p>
              <progress className="mt-2 h-2 w-full accent-[var(--color-primary)]" aria-label="Progress" value={progress.current - 1} max={progress.total} />
            </div>
          ) : (
            <p className="mb-3 text-sm leading-6 text-[var(--color-text-secondary)]">
              <strong className="text-[var(--color-text-primary)]">{presetLabel(settings.presetId) ?? "You will get"}:</strong> {[...describeSettings(settings), ...qualityFact(settings)].join(" · ")}
            </p>
          )}
          {/* aria-disabled keeps the keyboard focus here while the work runs. */}
          <Button
            fullWidth size="lg" className="min-h-12 aria-disabled:cursor-progress aria-disabled:opacity-60" aria-disabled={busy || undefined} onClick={() => void run()}
            leftIcon={work?.kind === "processing" ? <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden /> : <Sparkles className="h-5 w-5" aria-hidden />}
          >
            {work?.kind === "processing" ? "Working…" : action}
          </Button>
          {work?.kind === "processing" ? <Button fullWidth variant="secondary" className="mt-2" onClick={() => jobRef.current?.abort()}>Cancel</Button> : null}
        </div>
      </section>
    </div>,
  );
}

/** The picture before any work, shown with the shape the current settings will give it. */
function Planned({ item, settings, webp }: { item: ImageItem; settings: Settings; webp: boolean }) {
  const { source, error } = item;
  const plan = planSize(source.width, source.height, settings);
  const type = resolveFormat(settings, source, webp);
  const position = { center: "50% 50%", top: "50% 0%", bottom: "50% 100%", left: "0% 50%", right: "100% 50%" }[settings.cropFrom];
  const underLimit = settings.limitOn && source.size <= Number(settings.limitKB) * 1000;
  return (
    <div className="space-y-3">
      {error ? <p role="alert" className="rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3 py-2.5 text-sm leading-6 text-[var(--color-danger-text)]">{error}</p> : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={source.url} alt={`Preview of ${source.name}`}
        className={cn("mx-auto rounded-[var(--radius-md)]", checkerboard)}
        style={{ aspectRatio: `${plan.width} / ${plan.height}`, width: `min(100%, calc(${previewHeight} * ${plan.width / plan.height}))`, objectFit: plan.cropped ? "cover" : "fill", objectPosition: position }}
      />
      <p dir="auto" className="text-sm font-bold text-[var(--color-text-primary)] [overflow-wrap:anywhere]">{source.name}</p>
      <dl className="grid gap-x-6 gap-y-1 text-sm leading-6 text-[var(--color-text-secondary)] sm:grid-cols-2">
        <div><dt className="inline font-bold">Now: </dt><dd className="inline">{formatBytes(source.size)}, {source.width} × {source.height} px, {formatLabel(source.type)}</dd></div>
        <div><dt className="inline font-bold">New file: </dt><dd className="inline">{plan.width} × {plan.height} px, {formatLabel(type)}</dd></div>
      </dl>
      {plan.heldBack ? <p className="text-sm leading-6 text-[var(--color-text-secondary)]">This picture is smaller than the size you chose, so it will not be enlarged.</p> : null}
      {underLimit ? <p className="text-sm leading-6 text-[var(--color-text-secondary)]">This file is already under your limit. You can use it as it is.</p> : null}
      {source.animated ? <p className="text-sm leading-6 text-[var(--color-warning-text)]">This is an animation. The new file will only have the first frame.</p> : null}
    </div>
  );
}
