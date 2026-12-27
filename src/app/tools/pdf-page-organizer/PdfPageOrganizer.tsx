"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ArrowDown, ArrowDownUp, ArrowUp, Copy, Download, Eye, FileText, GripVertical, Move, Plus, RotateCcw, RotateCw, Trash2, Undo2 } from "lucide-react";
import { closestCenter, DndContext, MouseSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { PDFDocument } from "pdf-lib";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { cn } from "@/lib/cn";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { EntryScreen } from "./EntryScreen";
import { LeaveDialog } from "@/features/pdf/page/LeaveDialog";
import { MovePagesDialog } from "./MovePagesDialog";
import { PageEditor, type EditorTool, type Unapplied } from "./PageEditor";
import { emptyHistory, pageHistory } from "./pageHistory";
import { PdfPagePreview } from "./PdfPagePreview";
import { movePageSelection, type PageDestination } from "./movePageSelection";
import { PageThumbnail } from "@/features/pdf/page/PageThumbnail";
import { parsePageRange } from "@/features/pdf/pageRange";
import { PDF_TASKS, START_TASK_EVENT, type PdfTaskId } from "./pdfTasks";
import type { Signature } from "./SignaturePanel";
import type { OrganizedPage } from "./pdfPages";
import { applyDraft, type PageMark } from "@/features/pdf/page/pageMarks";
import { TaskGuide } from "./TaskGuide";
import { hasUnsavedChanges } from "./unsavedChanges";
import { useFileDrop } from "@/features/pdf/useFileDrop";
import { useLeaveGuard } from "@/features/pdf/page/useLeaveGuard";

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PAGES = 300;
const button = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-default disabled:opacity-50";
const secondary = `${button} border-[var(--color-border-default)] bg-[var(--color-surface-base)] text-[var(--color-text-primary)] enabled:hover:bg-[var(--color-control-hover)]`;
const primary = `${button} border-transparent bg-[var(--color-primary)] text-[var(--color-primary-text)] enabled:hover:bg-[var(--color-primary-hover)]`;

type Source = {
  id: string;
  name: string;
  bytes: number;
  pdf: PDFDocument;
  preview: PDFDocumentProxy;
};

function sameUnapplied(a: Unapplied | null, b: Unapplied | null) {
  return a?.draft?.mark === b?.draft?.mark && a?.signature === b?.signature;
}

function PageCard({
  page, source, position, selected, previewed, disabled, onToggle, onPreview,
}: {
  page: OrganizedPage;
  source: Source;
  position: number;
  selected: boolean;
  previewed: boolean;
  disabled: boolean;
  onToggle: () => void;
  onPreview: () => void;
}) {
  const { setNodeRef, setActivatorNodeRef, transform, transition, isDragging, listeners } =
    useSortable({ id: page.id, disabled });
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition,
        zIndex: isDragging ? 1 : undefined,
      }}
      className={cn(
        "relative min-w-0 rounded-xl border",
        selected
          ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]"
          : "border-[var(--color-border-default)] bg-[var(--color-surface-subtle)]",
        previewed && "xl:ring-2 xl:ring-[var(--color-primary)] xl:ring-offset-2",
      )}
    >
      <button
        type="button"
        disabled={disabled}
        aria-pressed={selected}
        onClick={onToggle}
        className="block w-full min-w-0 scroll-mb-40 scroll-mt-28 rounded-xl p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] sm:p-3"
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute left-2 top-2 z-10 grid size-5 place-items-center rounded border text-xs font-bold",
            selected
              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-text)]"
              : "border-[var(--color-text-secondary)] bg-[var(--color-surface-base)]",
          )}
        >
          {selected ? "✓" : ""}
        </span>
        <PageThumbnail document={source.preview} pageNumber={page.index + 1} rotation={page.rotation} />
        <span className="mt-2 flex min-w-0 items-center gap-1.5 text-xs text-[var(--color-text-primary)]">
          <span className="shrink-0 rounded border border-[var(--color-border-default)] px-1 font-bold"><span className="sr-only">Output page </span>{position}</span>
          <span className="min-w-0 truncate" title={`${source.name} · p${page.index + 1}`}>{source.name}</span>
          <span className="shrink-0 text-[var(--color-text-secondary)]">p{page.index + 1}</span>
        </span>
        {page.marks?.length ? (
          <span className="mt-1 block text-xs font-semibold text-[var(--color-primary-text-strong)]">
            {page.marks.length} {page.marks.length === 1 ? "mark" : "marks"} added
          </span>
        ) : null}
      </button>
      <button
        type="button"
        aria-label={`Preview output page ${position}`}
        title={`Preview page ${position}`}
        disabled={disabled}
        onClick={onPreview}
        className="ml-auto flex min-h-11 scroll-mb-40 scroll-mt-28 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[var(--color-text-secondary)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-primary)] enabled:hover:bg-[var(--color-control-hover)]"
      >
        <Eye aria-hidden className="size-4" /> Preview
      </button>
      <span
        ref={setActivatorNodeRef}
        {...listeners}
        aria-hidden="true"
        title="Drag to reorder"
        className="absolute right-1 top-1 hidden size-8 cursor-grab place-items-center rounded-md text-[var(--color-text-secondary)] active:cursor-grabbing [@media(pointer:fine)]:grid"
      >
        <GripVertical className="size-4" />
      </span>
    </li>
  );
}

export default function PdfPageOrganizer() {
  const input = useRef<HTMLInputElement>(null);
  const section = useRef<HTMLElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  // The task chosen before a file was open. Kept until files open, or file selection is cancelled.
  const intent = useRef<PdfTaskId | null>(null);
  const [task, setTask] = useState<PdfTaskId | null>(null);
  // A task named in the address, from a link such as Sign a PDF in the PDF Center.
  const linked = useRef<PdfTaskId | null>(null);
  const [linkedTask, setLinkedTask] = useState<PdfTaskId | null>(null);
  const [guideFocus, setGuideFocus] = useState(0);
  const loadingTasks = useRef(new Set<PDFDocumentLoadingTask>());
  const busy = useRef(false);
  const lifetime = useRef<AbortController | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [{ past, present: pages, future }, dispatch] = useReducer(pageHistory, emptyHistory);
  const [selected, setSelected] = useState<string[]>([]);
  const [previewId, setPreviewId] = useState<string>();
  const [dialog, setDialog] = useState<"preview" | "edit" | null>(null);
  const [editorTool, setEditorTool] = useState<EditorTool>("select");
  // Mark steps made since the editor opened, so its Undo never reaches back to page changes.
  const [steps, setSteps] = useState({ done: 0, undone: 0 });
  const [signatures, setSignatures] = useState<Signature[]>([]);
  const [moveDialog, setMoveDialog] = useState(false);
  const [range, setRange] = useState("");
  const [rangeError, setRangeError] = useState("");
  const [pending, setPending] = useState("");
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  // The last full arrangement that was downloaded. Selected-page exports do not count.
  const [downloaded, setDownloaded] = useState<OrganizedPage[] | null>(null);
  const [exportFailed, setExportFailed] = useState(false);
  // Work open in the editor stays there when people are asked about leaving. A
  // download includes it without applying it, so nothing changes underneath them.
  const unapplied = useRef<Unapplied | null>(null);
  const downloadedUnapplied = useRef<Unapplied | null>(null);
  const [open, setOpen] = useState({ draft: false, signature: false, downloaded: false });
  const trackUnapplied = useCallback((next: Unapplied | null) => {
    unapplied.current = next;
    const state = { draft: Boolean(next?.draft), signature: Boolean(next?.signature), downloaded: Boolean(next) && sameUnapplied(next, downloadedUnapplied.current) };
    // Typing reports every keystroke; only a change of state needs a render.
    setOpen((current) => current.draft === state.draft && current.signature === state.signature && current.downloaded === state.downloaded ? current : state);
  }, []);
  const pageChanges = hasUnsavedChanges(pages, sources.map((source) => ({ id: source.id, pageCount: source.pdf.getPageCount() })), downloaded);
  // A downloaded draft is in `downloaded` but not in `pages`, so only the flag can tell.
  const modified = open.draft ? !open.downloaded : pageChanges || (open.signature && !open.downloaded);
  const leaveGuard = useLeaveGuard(modified);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }));

  const [viewport, setViewport] = useState<{ height: number; top: number }>();

  useEffect(() => {
    const visual = window.visualViewport;
    if (dialog !== "edit" || !visual) return;
    const fit = () => setViewport(visual.scale > 1.01 ? undefined : { height: visual.height, top: visual.offsetTop });
    fit();
    visual.addEventListener("resize", fit);
    visual.addEventListener("scroll", fit);
    return () => {
      visual.removeEventListener("resize", fit);
      visual.removeEventListener("scroll", fit);
    };
  }, [dialog]);

  useEffect(() => {
    const tasks = loadingTasks.current;
    const controller = new AbortController();
    lifetime.current = controller;
    return () => {
      controller.abort();
      for (const task of tasks) void task.destroy().catch(() => {});
      tasks.clear();
    };
  }, []);

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const selectedIds = new Set(selected);
  const chosen = pages.filter((page) => selectedIds.has(page.id));
  const previewIndex = Math.max(0, pages.findIndex((page) => page.id === previewId));
  const previewPage = pages[previewIndex];
  const previewSource = previewPage && sourceById.get(previewPage.sourceId);
  const previewProps = previewPage && previewSource ? {
    document: previewSource.preview,
    pageNumber: previewPage.index + 1,
    rotation: previewPage.rotation,
    position: previewIndex + 1,
    total: pages.length,
    source: previewSource.name,
    marks: previewPage.marks ?? [],
    onEdit: () => openEditor(),
    onStep: (offset: number) => setPreviewId(pages[previewIndex + offset]?.id),
  } : null;

  function editMarks(update: (marks: PageMark[]) => PageMark[]) {
    const id = previewPage?.id;
    setSteps((current) => ({ done: current.done + 1, undone: 0 }));
    dispatch({ type: "edit", update: (list) => list.map((page) => page.id === id ? { ...page, marks: update(page.marks ?? []) } : page) });
    setStatus("Updated page marks.");
  }
  const selectedPage = chosen.length === 1 ? chosen[0] : undefined;
  const selectedPosition = selectedPage ? pages.indexOf(selectedPage) : -1;
  const disabled = Boolean(pending);
  // Only a page the person chose, or the only page there is.
  const editPage = pages.length === 1 ? pages[0] : selectedPage;

  const drop = useFileDrop(!disabled && !dialog && !moveDialog && !leaveGuard.target, (files) => void addFiles(files));

  /** Never replaces open files: with a workspace open, it only shows the steps. */
  function startTask(id: PdfTaskId) {
    if (busy.current) return;
    if (sources.length) {
      setTask(id);
      setGuideFocus((count) => count + 1);
      return;
    }
    intent.current = id;
    input.current?.click();
  }

  const latestStart = useRef(startTask);
  useEffect(() => { latestStart.current = startTask; });
  useEffect(() => {
    const start = (event: Event) => latestStart.current((event as CustomEvent<PdfTaskId>).detail);
    const forget = () => { intent.current = linked.current; };
    const picker = input.current;
    window.addEventListener(START_TASK_EVENT, start);
    picker?.addEventListener("cancel", forget);
    return () => {
      window.removeEventListener(START_TASK_EVENT, start);
      picker?.removeEventListener("cancel", forget);
    };
  }, []);

  useEffect(() => {
    const wanted = PDF_TASKS.find(({ id }) => id === new URLSearchParams(window.location.search).get("task"));
    if (!wanted) return;
    linked.current = intent.current = wanted.id;
    setLinkedTask(wanted.id);
  }, []);

  // The button that opened the files is gone once they load, so focus moves to the next step.
  useEffect(() => {
    if (guideFocus) (guide.current ?? section.current)?.focus();
  }, [guideFocus]);

  // On a phone the chosen card can be far below the message.
  const entryError = errors.length > 0 && !pages.length;
  useEffect(() => {
    if (entryError) alert.current?.scrollIntoView({ block: "nearest" });
  }, [entryError, errors]);

  async function addFiles(inputFiles: File[] | (() => Promise<File[]>)) {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || busy.current || (Array.isArray(inputFiles) && !inputFiles.length)) return;
    busy.current = true;
    setPending("Opening PDFs…");
    setErrors([]);
    setStatus("");

    const addedSources: Source[] = [];
    const addedPages: OrganizedPage[] = [];
    const rejected: string[] = [];
    let totalBytes = sources.reduce((sum, source) => sum + source.bytes, 0);
    let totalPages = Math.max(
      sources.reduce((sum, source) => sum + source.pdf.getPageCount(), 0),
      pages.length,
      ...past.map((previous) => previous.length),
      ...future.map((next) => next.length),
    );
    try {
      const files = typeof inputFiles === "function" ? await inputFiles() : inputFiles;
      // The export code is fetched now too, so a download still works if the connection drops later.
      const [{ PDFDocument }, { openPdfPreview }] = await Promise.all([
        import("pdf-lib"),
        import("@/features/pdf/openPdf"),
        import("./pdfPages"),
      ]);

      for (const file of files) {
        if (signal.aborted) break;
        if (totalBytes + file.size > MAX_BYTES) {
          rejected.push(`${file.name}: exceeds the 50 MB workspace limit.`);
          continue;
        }
        if (file.type && file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
          rejected.push(`${file.name}: only PDF files can be added.`);
          continue;
        }
        let task: PDFDocumentLoadingTask | undefined;
        try {
          const bytes = await file.arrayBuffer();
          const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
          const count = pdf.getPageCount();
          if (!count || totalPages + count > MAX_PAGES) {
            rejected.push(`${file.name}: ${count ? "exceeds the 300-page workspace limit." : "has no pages."}`);
            continue;
          }

          if (signal.aborted) break;
          ({ task } = await openPdfPreview(bytes));
          if (signal.aborted) {
            await task.destroy();
            break;
          }
          loadingTasks.current.add(task);
          const preview = await task.promise;
          if (preview.numPages !== count) throw new Error("Inconsistent page count.");

          const id = crypto.randomUUID();
          addedSources.push({ id, name: file.name, bytes: file.size, pdf, preview });
          for (let index = 0; index < count; index += 1) {
            addedPages.push({ id: `${id}-${index}`, sourceId: id, index, rotation: 0 });
          }
          totalBytes += file.size;
          totalPages += count;
        } catch (error) {
          if (task) {
            loadingTasks.current.delete(task);
            await task.destroy().catch(() => {});
          }
          // pdf-lib's EncryptedPDFError fails `instanceof` in its published build, so match the message.
          const passwordProtected = error instanceof Error &&
            (error.name === "PasswordException" || /is encrypted/i.test(error.message));
          rejected.push(`${file.name}: ${passwordProtected ? "encrypted or password-protected PDFs are unsupported." : "could not open this PDF."}`);
        }
      }
    } catch {
      rejected.push("The PDF tools could not load. Try adding the files again.");
    } finally {
      busy.current = false;
      if (!signal.aborted && addedSources.length) {
        setSources((current) => [...current, ...addedSources]);
        dispatch({ type: "append", pages: addedPages });
        if (intent.current) setTask(intent.current);
        intent.current = null;
        if (!sources.length) setGuideFocus((count) => count + 1);
        setStatus(`Added ${addedPages.length} ${addedPages.length === 1 ? "page" : "pages"}.`);
      }
      if (!signal.aborted) {
        setErrors(rejected);
        setPending("");
      }
    }
  }

  function applyEdit(next: OrganizedPage[], message: string) {
    if (next === pages) return;
    dispatch({ type: "edit", update: () => next });
    setStatus(message);
  }

  function reorder(from: string, to: string) {
    const sourceIndex = pages.findIndex((page) => page.id === from);
    const targetIndex = pages.findIndex((page) => page.id === to);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;
    const next = [...pages];
    const [page] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, page);
    applyEdit(next, `Moved page to position ${targetIndex + 1}.`);
  }

  function handleDrag({ active, over }: DragEndEvent) {
    if (over && !busy.current) reorder(String(active.id), String(over.id));
  }

  function moveSelected(offset: number) {
    const target = pages[selectedPosition + offset];
    if (selectedPage && target) reorder(selectedPage.id, target.id);
  }

  function chooseRange() {
    const positions = parsePageRange(range, pages.length);
    if (!positions) {
      setRangeError(`Enter pages from 1 to ${pages.length}, for example 1${pages.length >= 3 ? ", 3" : ""}.`);
      return;
    }
    setRangeError("");
    setSelected(positions.map((position) => pages[position].id));
  }

  function moveSelection(destination: PageDestination) {
    const next = movePageSelection(pages, selectedIds, destination);
    if (!next) return;
    setMoveDialog(false);
    if (next === pages) {
      setStatus("The selection is already in that position.");
      return;
    }
    const first = next.findIndex((page) => selectedIds.has(page.id)) + 1;
    const last = first + chosen.length - 1;
    applyEdit(next, first === last ? `Moved to page ${first}.` : `Moved to pages ${first}–${last}.`);
  }

  function openPagePreview(pageId: string) {
    setPreviewId(pageId);
    if (!window.matchMedia("(min-width: 80rem)").matches) setDialog("preview");
  }

  function openEditor(tool: EditorTool = "select") {
    setEditorTool(tool);
    setSteps({ done: 0, undone: 0 });
    setDialog("edit");
  }

  function reversePages() {
    // Every page, or only the chosen ones in the places they already have.
    const turning = chosen.length > 1 ? chosen : pages;
    const reversed = [...turning].reverse();
    const ids = new Set(turning.map((page) => page.id));
    applyEdit(pages.map((page) => ids.has(page.id) ? reversed.shift()! : page), turning === pages ? "Reversed the order of all pages." : "Reversed the order of the selected pages.");
  }

  function duplicateSelected() {
    if (!chosen.length || pages.length + chosen.length > MAX_PAGES) return;
    const copies = new Map(chosen.map((page) => [page.id, { ...page, id: crypto.randomUUID() }]));
    const next = pages.flatMap((page) => {
      const copy = copies.get(page.id);
      return copy ? [page, copy] : [page];
    });
    applyEdit(next, `Duplicated ${chosen.length} ${chosen.length === 1 ? "page" : "pages"}.`);
    setSelected(Array.from(copies.values(), (page) => page.id));
  }

  function rotateSelected(degrees: number) {
    applyEdit(pages.map((page) => selected.includes(page.id)
      ? { ...page, rotation: (page.rotation + degrees + 360) % 360 }
      : page), "Rotated the selected pages.");
  }

  function undo() {
    if (!past.length) return;
    dispatch({ type: "undo" });
    setStatus("Undid the last page change.");
  }

  async function exportPdf(onlySelected: boolean) {
    const extra = onlySelected ? null : unapplied.current;
    const draft = extra?.draft;
    const output = onlySelected ? chosen : !draft ? pages : pages.map((page) =>
      page.id === previewPage?.id ? { ...page, marks: applyDraft(page.marks ?? [], draft) } : page);
    if (busy.current || !output.length) return;
    busy.current = true;
    setPending("Preparing PDF…");
    setStatus("");
    setErrors([]);
    setExportFailed(false);
    try {
      const { createOrganizedPdf } = await import("./pdfPages");
      const bytes = await createOrganizedPdf(output, new Map(sources.map((source) => [source.id, source.pdf])));
      const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      downloadBlobFile({ blob, filename: onlySelected ? "selected-pages.pdf" : "organized.pdf" });
      if (output.length === pages.length) {
        setDownloaded(output);
        downloadedUnapplied.current = extra;
        // Compares with what is open now, in case it changed during the export.
        trackUnapplied(unapplied.current);
      }
      const pictures = output.flatMap((page) => page.marks ?? []).filter((mark) => mark.kind === "text" && !mark.shaped).length;
      setStatus(`Prepared a PDF with ${output.length} ${output.length === 1 ? "page" : "pages"}.${pictures ? ` ${pictures} text ${pictures === 1 ? "block was" : "blocks were"} saved as a picture and cannot be selected.` : ""}`);
    } catch {
      setExportFailed(true);
      setErrors(["The PDF could not be exported. Try again, or export fewer pages."]);
    } finally {
      setPending("");
      busy.current = false;
    }
  }

  const messages = (
    <div className={cn((errors.length > 0 || (sources.length > 0 && (pending || status))) && "mb-3")}>
      <p role="status" className={cn("text-sm text-[var(--color-text-secondary)]", (!sources.length || (!pending && !status)) && "sr-only")}>{pending || status}</p>
      {errors.length > 0 && (
        <div ref={alert} role="alert" className="scroll-mt-28">
          <ul className="mt-2 grid list-disc gap-1 rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-3 pl-7 text-sm text-[var(--color-danger-text)] [overflow-wrap:anywhere]">
            {errors.map((error, index) => <li key={index}>{error}</li>)}
          </ul>
        </div>
      )}
    </div>
  );

  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-label="PDF Studio workspace"
      className="scroll-mt-28 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] focus:outline-none"
    >
      <input
        ref={input}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void addFiles(files);
        }}
      />
      {sources.length > 0 && drop !== "idle" && (
        <div aria-hidden className={cn(
          "pointer-events-none fixed inset-2 z-50 grid place-items-center rounded-2xl border-4 border-dashed",
          drop === "ready" ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]" : "border-[var(--color-danger)] bg-[var(--color-danger-bg)]",
        )}>
          <p className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-6 py-4 text-xl font-bold shadow-[var(--shadow-card)]">
            {drop === "ready" ? "Drop to add PDFs" : "Only PDF files can be added"}
          </p>
        </div>
      )}
      {!sources.length ? (
        <div className="p-3 sm:p-5">
          {messages}
          <EntryScreen
            drop={drop}
            opening={disabled}
            task={linkedTask}
            onChoose={() => input.current?.click()}
            onSamples={() => void addFiles(async () => {
              const { createSamplePdfs } = await import("@/features/pdf/samplePdfs");
              return createSamplePdfs();
              })}
            onTask={startTask}
          />
        </div>
      ) : (
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside className="min-w-0 border-b border-[var(--color-border-default)] p-3 sm:p-4 lg:border-b-0 lg:border-r">
          <h2 className="sr-only text-base font-bold lg:not-sr-only">Files</h2>
          {sources.length > 0 && (
            <ul className="mb-3 flex max-h-40 flex-wrap gap-x-4 gap-y-1 overflow-y-auto lg:mt-3 lg:grid lg:max-h-64">
              {sources.map((source) => (
                <li key={source.id} className="flex min-w-0 max-w-full items-center gap-2 py-1 text-sm" title={source.name}>
                  <FileText aria-hidden className="size-4 shrink-0 text-[var(--color-primary-text-strong)]" />
                  <span className="truncate">{source.name}</span>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={`${secondary} w-full border-[var(--color-primary-border)]`} onClick={() => input.current?.click()} disabled={disabled}>
            <Plus aria-hidden className="size-4" /> Add PDFs
          </button>
        </aside>
        <div className="min-w-0 p-3 sm:p-4">
          {messages}
          {pages.length === 0 ? (
            <div className="grid min-h-56 place-content-center justify-items-center gap-2 rounded-xl border border-dashed border-[var(--color-border-default)] px-4 text-center">
              <FileText aria-hidden className="size-8 text-[var(--color-primary-text-strong)]" />
              <h2 className="text-lg font-bold">No pages in the output</h2>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Undo the last change to restore pages, or add another PDF.
              </p>
              {past.length > 0 && <button type="button" className={secondary} disabled={disabled} onClick={undo}><Undo2 aria-hidden className="size-4" /> Undo</button>}
            </div>
          ) : (
            <>
              <TaskGuide
                ref={guide}
                task={task}
                page={editPage ? pages.indexOf(editPage) + 1 : null}
                disabled={disabled}
                onTask={setTask}
                onEdit={(tool) => {
                  setPreviewId(editPage?.id);
                  openEditor(tool);
                }}
              />
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Pages</h2>
                  <p className="text-sm text-[var(--color-text-secondary)]">{pages.length} {pages.length === 1 ? "page" : "pages"} · {chosen.length} selected</p>
                </div>
                <div role="group" aria-label="Page actions" className="flex flex-wrap gap-1.5">
                  <button type="button" className={secondary} disabled={disabled || !past.length} onClick={undo}><Undo2 aria-hidden className="size-4" /> Undo</button>
                  <button type="button" className={secondary} aria-label="Move page earlier" disabled={disabled || selectedPosition <= 0} onClick={() => moveSelected(-1)}><ArrowUp aria-hidden className="size-4" /> Earlier</button>
                  <button type="button" className={secondary} aria-label="Move page later" disabled={disabled || selectedPosition < 0 || selectedPosition >= pages.length - 1} onClick={() => moveSelected(1)}><ArrowDown aria-hidden className="size-4" /> Later</button>
                  <button type="button" className={secondary} disabled={disabled || !chosen.length} onClick={() => rotateSelected(-90)}><RotateCcw aria-hidden className="size-4" /> Rotate left</button>
                  <button type="button" className={secondary} disabled={disabled || !chosen.length} onClick={() => rotateSelected(90)}><RotateCw aria-hidden className="size-4" /> Rotate right</button>
                  <button type="button" className={secondary} disabled={disabled || !chosen.length || pages.length + chosen.length > MAX_PAGES} onClick={duplicateSelected}><Copy aria-hidden className="size-4" /> Duplicate</button>
                  <button type="button" className={secondary} disabled={disabled || !chosen.length} onClick={() => {
                    applyEdit(pages.filter((page) => !selected.includes(page.id)), "Removed the selected pages.");
                    setSelected([]);
                  }}><Trash2 aria-hidden className="size-4" /> Remove</button>
                </div>
              </div>
              <div className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border border-[var(--color-border-default)] p-2.5">
                <form className="flex min-w-0 items-end gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  chooseRange();
                }}>
                  <label className="grid min-w-0 gap-1 text-xs font-semibold">
                    Page range
                    <input
                      type="text"
                      value={range}
                      onChange={(event) => {
                        setRange(event.currentTarget.value);
                        setRangeError("");
                      }}
                      placeholder="1, 3–5"
                      aria-invalid={Boolean(rangeError)}
                      aria-describedby={rangeError ? "pdf-page-range-error" : undefined}
                      disabled={disabled}
                      className="min-h-11 w-28 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-2 text-sm"
                    />
                  </label>
                  <button type="submit" className={secondary} disabled={disabled || !range.trim()}>Select range</button>
                </form>
                <button type="button" className={secondary} disabled={disabled || chosen.length === pages.length} onClick={() => {
                  setSelected(pages.map((page) => page.id));
                  setRangeError("");
                }}>Select all</button>
                {pages.length > 1 && (["odd", "even"] as const).map((kind) => (
                  // Counted by position in the output, which is the number shown on each page.
                  <button key={kind} type="button" className={secondary} disabled={disabled} onClick={() => {
                    const picked = pages.filter((_, index) => index % 2 === (kind === "odd" ? 0 : 1));
                    setSelected(picked.map((page) => page.id));
                    setRangeError("");
                    setStatus(`Selected ${picked.length} ${kind} ${picked.length === 1 ? "page" : "pages"}, counted by position.`);
                  }}>Select {kind}</button>
                ))}
                {chosen.length > 0 && <button type="button" className={secondary} disabled={disabled} onClick={() => {
                  setSelected([]);
                  setRangeError("");
                }}>Clear selection</button>}
                <button type="button" className={secondary} onClick={() => setMoveDialog(true)} disabled={disabled || !chosen.length || chosen.length === pages.length}><Move aria-hidden className="size-4" /> Move selected</button>
                {pages.length > 1 && <button type="button" className={secondary} disabled={disabled} onClick={reversePages}><ArrowDownUp aria-hidden className="size-4" /> Reverse {chosen.length > 1 ? "selected" : "order"}</button>}
                {rangeError && <p id="pdf-page-range-error" role="alert" className="basis-full text-sm text-[var(--color-text-secondary)]">{rangeError}</p>}
              </div>
              {chosen.length > 0 && pages.length + chosen.length > MAX_PAGES && (
                <p className="mb-3 text-sm text-[var(--color-text-secondary)]">Reduce the selection to stay within the 300-page output limit.</p>
              )}
              <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDrag}>
                  <SortableContext items={pages} strategy={rectSortingStrategy}>
                    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-2 2xl:grid-cols-3">
                      {pages.map((page, index) => (
                        <PageCard
                          key={page.id}
                          page={page}
                          position={index + 1}
                          source={sourceById.get(page.sourceId)!}
                          selected={selectedIds.has(page.id)}
                          previewed={previewPage?.id === page.id}
                          onPreview={() => openPagePreview(page.id)}
                          disabled={disabled}
                          onToggle={() => setSelected((current) => current.includes(page.id) ? current.filter((id) => id !== page.id) : [...current, page.id])}
                        />
                      ))}
                    </ol>
                  </SortableContext>
                </DndContext>
                {previewProps && <div className="sticky top-24 hidden h-[min(68vh,40rem)] min-w-0 rounded-xl border border-[var(--color-border-default)] p-3 xl:block">
                  <PdfPagePreview {...previewProps} />
                </div>}
              </div>
            </>
          )}
        </div>
      </div>
      )}
      {leaveGuard.target && (
        <LeaveDialog
          unsaved={modified}
          canDownload={pages.length > 0}
          busy={disabled}
          note={[
            open.draft && "The change you have not applied yet will be in the download.",
            open.signature && "The signature you have not placed yet will not be in the download.",
          ].filter(Boolean).join(" ")}
          error={exportFailed ? errors[0] : undefined}
          onStay={() => {
            setExportFailed(false);
            leaveGuard.stay();
          }}
          onDownload={() => void exportPdf(false)}
          onLeave={leaveGuard.leave}
        />
      )}
      {moveDialog && (
        <MovePagesDialog pages={pages} selection={selectedIds} onDismiss={() => setMoveDialog(false)} onMove={moveSelection} />
      )}
      {dialog && previewProps && previewPage && (
        <ModalDialog
          // Remounting on a mode change moves focus to the new mode's main button.
          key={dialog}
          aria-label={dialog === "edit" ? "Page editor" : "Full-page preview"}
          onDismiss={() => setDialog(null)}
          initialFocus="[data-autofocus]"
          style={dialog === "edit" ? viewport : undefined}
          className={cn(
            "fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-[var(--color-surface-base)] text-[var(--color-text-primary)] backdrop:bg-black/45",
            dialog === "edit" ? "p-0" : "p-3 pb-[max(1rem,env(safe-area-inset-bottom))]",
          )}
        >
          {dialog === "edit" ? (
            <PageEditor
              {...previewProps}
              initialTool={editorTool}
              pageId={previewPage.id}
              signatures={signatures}
              onSignatures={setSignatures}
              onMarks={editMarks}
              canUndo={steps.done > 0 && past.length > 0}
              canRedo={steps.undone > 0 && future.length > 0}
              onUndo={() => {
                setSteps(({ done, undone }) => ({ done: done - 1, undone: undone + 1 }));
                dispatch({ type: "undo" });
              }}
              onRedo={() => {
                setSteps(({ done, undone }) => ({ done: done + 1, undone: undone - 1 }));
                dispatch({ type: "redo" });
              }}
              onClose={() => setDialog(null)}
              onUnapplied={trackUnapplied}
              visibleHeight={viewport?.height}
            />
          ) : <PdfPagePreview {...previewProps} onClose={() => setDialog(null)} />}
        </ModalDialog>
      )}
      {pages.length > 0 && (
        <footer className="sticky bottom-0 z-20 grid gap-2 rounded-b-xl border-t border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex sm:items-center sm:justify-between sm:px-4">
          <p className={cn("text-xs font-semibold sm:text-sm", !modified && "hidden sm:block")}>{pages.length} {pages.length === 1 ? "page" : "pages"} in output{modified && <span className="font-normal text-[var(--color-text-secondary)]"> · Changes not downloaded</span>}</p>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <button type="button" className={cn(secondary, "px-2 leading-tight sm:px-3")} disabled={disabled || !chosen.length} onClick={() => void exportPdf(true)}>Export selected{chosen.length > 0 && ` (${chosen.length})`}</button>
            <button type="button" className={cn(primary, "px-2 leading-tight sm:px-3")} disabled={disabled} onClick={() => void exportPdf(false)}><Download aria-hidden className="hidden size-4 sm:block" /> Download all pages</button>
          </div>
        </footer>
      )}
    </section>
  );
}
