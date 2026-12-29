"use client";

import { useId, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { ModalDialog } from "@/components/ui/ModalDialog";

const SHEET = "pomo-scope fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface-base)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-left text-[var(--color-text-primary)] shadow-xl backdrop:bg-black/50 sm:inset-0 sm:m-auto sm:h-fit sm:rounded-2xl sm:p-6";

export function Sheet({ title, onClose, wide = false, initialFocus, children }: { title: string; onClose: () => void; wide?: boolean; initialFocus?: string; children: ReactNode }) {
  const id = useId();
  return (
    <ModalDialog aria-labelledby={id} onDismiss={onClose} initialFocus={initialFocus} className={`${SHEET} ${wide ? "sm:w-[min(46rem,calc(100%-2rem))]" : "sm:w-[min(30rem,calc(100%-2rem))]"}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 id={id} className="text-xl font-bold">{title}</h2>
        <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" onClick={onClose} aria-label="Close"><X className="h-5 w-5" aria-hidden /></Button>
      </div>
      {children}
    </ModalDialog>
  );
}

/** For when the control that was used is about to disappear. Runs after the page has updated. */
export function moveFocus(selector: string) {
  setTimeout(() => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }), 0);
}

export type ConfirmRequest = {
  title: string;
  body: ReactNode;
  confirm: string;
  cancel?: string;
  danger?: boolean;
  /** Set when the question is about one session. It closes itself if that session ends first. */
  sessionId?: string | null;
  extra?: { label: string; run: () => void };
  run: () => void;
};

export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest; onClose: () => void }) {
  return (
    <Sheet title={request.title} onClose={onClose} initialFocus="[data-cancel]">
      <div className="space-y-2 text-sm leading-6 text-[var(--color-text-secondary)]">{request.body}</div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {request.extra ? <Button variant="outline" onClick={request.extra.run}>{request.extra.label}</Button> : null}
        <Button data-cancel variant="secondary" onClick={onClose}>{request.cancel ?? "Cancel"}</Button>
        <Button variant={request.danger ? "danger" : "primary"} onClick={() => { onClose(); request.run(); }}>{request.confirm}</Button>
      </div>
    </Sheet>
  );
}

/** Keeps what is being typed, and only passes on values that are in range. */
export function NumberField({ label, value, min, max, onCommit }: { label: string; value: number; min: number; max: number; onCommit: (value: number) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const valid = (text: string) => text.trim() !== "" && Number.isFinite(Number(text)) && Number(text) >= min && Number(text) <= max;
  const bad = draft !== null && !valid(draft);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step="any"
        value={draft ?? String(value)}
        aria-invalid={bad || undefined}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          setDraft(event.target.value);
          if (valid(event.target.value)) onCommit(Number(event.target.value));
        }}
        onBlur={() => setDraft(null)}
      />
      <p id={`${id}-hint`} className={`mt-1 text-xs ${bad ? "font-semibold text-[var(--color-danger-text)]" : "text-[var(--color-text-secondary)]"}`}>{bad ? `Enter a number from ${min} to ${max}.` : `${min} to ${max}`}</p>
    </div>
  );
}

export function Check({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex min-h-11 items-start gap-3 rounded-[var(--radius-md)] py-2">
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="min-w-0 text-sm">
        <span className="font-semibold">{label}</span>
        {hint ? <span className="block text-[var(--color-text-secondary)]">{hint}</span> : null}
      </span>
    </label>
  );
}
