"use client";

import { useState } from "react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import type { OrganizedPage } from "./pdfPages";
import type { PageDestination } from "./movePageSelection";

const fieldClass = "min-h-11 w-full rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-3 text-sm";

export function MovePagesDialog({
  pages,
  selection,
  onDismiss,
  onMove,
}: {
  pages: OrganizedPage[];
  selection: ReadonlySet<string>;
  onDismiss: () => void;
  onMove: (destination: PageDestination) => void;
}) {
  const [placement, setPlacement] = useState<PageDestination["placement"]>("after");
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");
  const relative = placement === "before" || placement === "after";
  const count = selection.size;
  const title = `Move ${count} ${count === 1 ? "page" : "pages"}`;

  function submit() {
    if (!relative) {
      onMove({ placement });
      return;
    }

    const index = Number(number) - 1;
    const target = pages[index];
    if (!Number.isInteger(index) || !target) {
      setError(`Enter a page number from 1 to ${pages.length}.`);
      return;
    }
    if (selection.has(target.id)) {
      setError("Choose a destination page outside the selection.");
      return;
    }
    onMove({ placement, pageId: target.id });
  }

  return (
    <ModalDialog
      onDismiss={onDismiss}
      aria-labelledby="pdf-move-title"
      aria-describedby="pdf-move-description"
      initialFocus="#pdf-move-placement"
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-[var(--color-text-primary)] shadow-xl backdrop:bg-black/45 sm:inset-0 sm:m-auto sm:w-[min(28rem,calc(100%-2rem))] sm:rounded-2xl sm:p-6"
    >
      <h2 id="pdf-move-title" className="text-xl font-bold">{title}</h2>
      <p id="pdf-move-description" className="mt-1 text-sm text-[var(--color-text-secondary)]">
        Choose a destination in the current page order.
      </p>
      <form className="mt-4 grid gap-3" noValidate onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}>
        <label className="grid gap-1 text-sm font-semibold">
          Position
          <select id="pdf-move-placement" className={fieldClass} value={placement} onChange={(event) => {
            setPlacement(event.currentTarget.value as PageDestination["placement"]);
            setError("");
          }}>
            <option value="after">After page</option>
            <option value="before">Before page</option>
            <option value="start">At the beginning</option>
            <option value="end">At the end</option>
          </select>
        </label>
        {relative && (
          <label className="grid gap-1 text-sm font-semibold">
            Page number
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={pages.length}
              value={number}
              onChange={(event) => {
                setNumber(event.currentTarget.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "pdf-move-error" : undefined}
              className={fieldClass}
            />
          </label>
        )}
        {error && <p id="pdf-move-error" role="alert" className="text-sm text-[var(--color-text-secondary)]">{error}</p>}
        <div className="mt-2 grid gap-2 sm:flex sm:flex-row-reverse">
          <button type="submit" className="min-h-11 rounded-lg bg-[var(--color-primary)] px-4 font-semibold text-[var(--color-primary-text)]">{title}</button>
          <button type="button" onClick={onDismiss} className="min-h-11 rounded-lg border border-[var(--color-border-default)] px-4 font-semibold">Cancel</button>
        </div>
      </form>
    </ModalDialog>
  );
}
