"use client";

import type { Ref } from "react";
import { editorInput, editorPrimary } from "@/features/pdf/page/editorStyles";
import { PDF_TASKS, type PdfTask, type PdfTaskId } from "./pdfTasks";

/** One compact line of help above the pages. Changing the task never changes the pages. */
export function TaskGuide({ ref, task, page, disabled, onTask, onEdit }: {
  ref: Ref<HTMLDivElement>;
  task: PdfTaskId | null;
  /** The only selected page, or the only page there is. Never a guess. */
  page: number | null;
  disabled: boolean;
  onTask: (task: PdfTaskId | null) => void;
  onEdit: (tool: NonNullable<PdfTask["editor"]>["tool"]) => void;
}) {
  const current = PDF_TASKS.find((entry) => entry.id === task);
  const editor = current?.editor;
  return (
    <div
      ref={ref}
      role="group"
      aria-label="Task help"
      aria-describedby="pdf-task-steps"
      tabIndex={-1}
      className="mb-4 flex scroll-mt-28 flex-col gap-2 rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-surface-subtle)] p-2.5 focus:outline-none focus-visible:shadow-[var(--focus-ring)] sm:flex-row sm:flex-wrap sm:items-end sm:gap-3"
    >
      <label className="grid shrink-0 gap-1 text-xs font-semibold sm:w-52">
        What would you like to do?
        <select className={`${editorInput} font-normal`} value={task ?? ""} onChange={(event) => onTask((event.currentTarget.value || null) as PdfTaskId | null)}>
          <option value="">Choose a task</option>
          {PDF_TASKS.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
        </select>
      </label>
      <p id="pdf-task-steps" aria-live="polite" className="min-w-0 flex-1 text-sm leading-5 text-[var(--color-text-secondary)] sm:min-w-56 sm:self-center">
        {current?.steps ?? "Select pages below, then use the buttons. Choose a task here to see the steps."}
      </p>
      {editor && (
        <button type="button" className={editorPrimary} disabled={disabled || !page} onClick={() => onEdit(editor.tool)}>
          {page ? editor.action(page) : "Select one page first"}
        </button>
      )}
    </div>
  );
}
