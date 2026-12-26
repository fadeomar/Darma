"use client";

import { ArrowRight } from "lucide-react";
import { START_TASK_EVENT, type PdfTaskId } from "./pdfTasks";

/** Starts a task in the tool from the help content further down the page. */
export function StartTaskButton({ task, children }: { task: PdfTaskId; children: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent<PdfTaskId>(START_TASK_EVENT, { detail: task }))}
      className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg text-sm font-bold text-[var(--color-primary-text-strong)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
    >
      {children} <ArrowRight aria-hidden className="size-4" />
    </button>
  );
}
