"use client";

import { ArrowRight, FileUp, FileX2, LoaderCircle, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { PDF_TASKS, type PdfTaskId } from "./pdfTasks";
import type { DropState } from "@/features/pdf/useFileDrop";

// Set here because a card's own shadow would replace the site-wide focus ring.
const focus = "focus-visible:shadow-[var(--focus-ring)]";

/** Shown until the first file opens: one clear way in, and everything the tool can do. */
export function EntryScreen({ drop, opening, task, onChoose, onSamples, onTask }: {
  drop: DropState;
  opening: boolean;
  /** Chosen on another page, so people see that their choice was kept. */
  task?: PdfTaskId | null;
  onChoose: () => void;
  onSamples: () => void;
  onTask: (task: PdfTaskId) => void;
}) {
  const Icon = opening ? LoaderCircle : drop === "rejected" ? FileX2 : FileUp;
  const chosen = PDF_TASKS.find(({ id }) => id === task);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
      <div
        data-drop-state={drop}
        className={cn(
          "grid content-center justify-items-center gap-3 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors motion-reduce:transition-none",
          drop === "idle" && "border-[var(--color-primary-border)] bg-[var(--color-surface-subtle)]",
          drop === "ready" && "border-solid border-[var(--color-primary)] bg-[var(--color-primary-soft)]",
          drop === "rejected" && "border-solid border-[var(--color-danger)] bg-[var(--color-danger-bg)]",
        )}
      >
        <span className={cn("grid size-14 place-items-center rounded-2xl", drop === "rejected" ? "text-[var(--color-danger-text)]" : "bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]")}>
          <Icon aria-hidden className={cn("size-7", opening && "animate-spin motion-reduce:animate-none")} />
        </span>
        <h2 className="text-xl font-bold">
          {opening ? "Opening PDFs…" : drop === "ready" ? "Drop to add PDFs" : drop === "rejected" ? "Only PDF files can be added" : chosen ? chosen.title : "Add your PDFs"}
        </h2>
        {chosen && !opening && drop === "idle" ? <p className="text-sm">{chosen.description} Choose your PDF to begin.</p> : null}
        {/* Touch screens cannot drop files. */}
        <p className="hidden text-sm text-[var(--color-text-secondary)] [@media(pointer:fine)]:block">Drop them anywhere on this page, or choose them from your device.</p>
        <button
          type="button"
          disabled={opening}
          onClick={onChoose}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-6 text-base font-bold text-[var(--color-primary-text)] transition-colors enabled:hover:bg-[var(--color-primary-hover)] disabled:opacity-50 ${focus}`}
        >
          Choose PDF files
        </button>
        <button
          type="button"
          disabled={opening}
          onClick={onSamples}
          className={`min-h-11 rounded-lg px-3 text-sm font-semibold text-[var(--color-text-primary)] underline underline-offset-4 enabled:hover:bg-[var(--color-control-hover)] disabled:opacity-50 ${focus}`}
        >
          Try sample PDFs
        </button>
        <p className="text-sm text-[var(--color-text-secondary)]">One file or several. Up to 50 MB and 300 pages in total.</p>
        <p className="flex max-w-sm items-start gap-2 text-left text-sm text-[var(--color-text-secondary)]">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--color-accent-text)]" />
          <span><strong className="text-[var(--color-text-primary)]">Your PDFs stay on your device.</strong> No account, email or installation needed.</span>
        </p>
      </div>

      <section aria-labelledby="pdf-tasks-title" className="min-w-0">
        <h2 id="pdf-tasks-title" className="text-xl font-bold">What would you like to do?</h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">Pick a task and choose your PDF. We will show you the next step.</p>
        <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
          {PDF_TASKS.map(({ id, title, description, icon: TaskIcon, tint }) => (
            <li key={id}>
              <button
                type="button"
                data-pdf-task={id}
                disabled={opening}
                onClick={() => onTask(id)}
                className={`group flex h-full w-full items-start gap-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-3 text-left shadow-[var(--shadow-xs)] transition-colors enabled:hover:border-[var(--color-primary)] enabled:hover:bg-[var(--color-control-hover)] enabled:active:bg-[var(--color-control-active)] disabled:opacity-60 motion-reduce:transition-none ${focus}`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${tint}`}><TaskIcon aria-hidden className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-1 font-bold text-[var(--color-text-primary)]">
                    {title}
                    <ArrowRight aria-hidden className="size-4 shrink-0 text-[var(--color-text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--color-primary-text-strong)] motion-reduce:transition-none" />
                  </span>{" "}
                  <span className="mt-0.5 block text-sm leading-5 text-[var(--color-text-secondary)]">{description}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-[var(--color-text-secondary)]">You can also preview and zoom into pages, select a page range, undo changes and download everything as one PDF.</p>
      </section>
    </div>
  );
}
