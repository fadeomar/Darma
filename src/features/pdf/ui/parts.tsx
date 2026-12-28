"use client";

import type { ReactNode } from "react";
import { FileUp, FileX2, LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui";
import type { DropState } from "@/features/pdf/useFileDrop";
import { cn } from "@/lib/cn";

export const panel = "rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4 sm:p-5";
export const secondaryText = "text-sm leading-6 text-[var(--color-text-secondary)]";
export const labelText = "text-sm font-bold text-[var(--color-text-primary)]";
export const settingsGrid = "grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2";

export function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const count = (value: number, noun: string) => `${value} ${noun}${value === 1 ? "" : "s"}`;

export function Choice({ name, value, checked, onChange, title, children }: {
  name: string; value: string; checked: boolean; onChange: () => void; title: string; children?: ReactNode;
}) {
  return (
    <label className={cn(
      "flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border p-3 has-[:focus-visible]:shadow-[var(--focus-ring)]",
      checked ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]" : "border-[var(--color-border-default)] hover:bg-[var(--color-control-hover)]",
    )}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="mt-1 size-4 shrink-0 accent-[var(--color-primary)] focus-visible:outline-none" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-[var(--color-text-primary)]">{title}</span>
        {children ? <span className="block text-sm leading-5 text-[var(--color-text-secondary)]">{children}</span> : null}
      </span>
    </label>
  );
}

/** One setting chosen from a few options. */
export function Choices<T extends string>({ legend, name, value, options, onChange }: {
  legend: string; name: string; value: T; options: ReadonlyArray<{ value: T; title: string; help?: string }>; onChange: (value: T) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className={cn(labelText, "mb-2")}>{legend}</legend>
      {options.map((option) => (
        <Choice key={option.value} name={name} value={option.value} title={option.title} checked={value === option.value} onChange={() => onChange(option.value)}>{option.help}</Choice>
      ))}
    </fieldset>
  );
}

/** A labelled field. `children` gets the id to use. */
export function Labelled({ id, label, help, children }: { id: string; label: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className={labelText}>{label}</label>
      {children}
      {help ? <p id={`${id}-help`} className={secondaryText}>{help}</p> : null}
    </div>
  );
}

/** Shown until a file is open. */
export function FileEntry({ drop, opening, title, dropTitle, rejectedTitle, button, limits, privacy, onChoose, onSample, onCancel }: {
  drop: DropState; opening: boolean; title: string; dropTitle: string; rejectedTitle: string; button: string; limits: string; privacy: string;
  onChoose: () => void; onSample?: () => void; onCancel: () => void;
}) {
  const Icon = opening ? LoaderCircle : drop === "rejected" ? FileX2 : FileUp;
  return (
    <section
      aria-label={button}
      data-drop-state={drop}
      className={cn(
        "grid justify-items-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors motion-reduce:transition-none",
        drop === "idle" && "border-[var(--color-primary-border)] bg-[var(--color-surface-subtle)]",
        drop === "ready" && "border-solid border-[var(--color-primary)] bg-[var(--color-primary-soft)]",
        drop === "rejected" && "border-solid border-[var(--color-danger)] bg-[var(--color-danger-bg)]",
      )}
    >
      <span className={cn("grid size-14 place-items-center rounded-2xl", drop === "rejected" ? "text-[var(--color-danger-text)]" : "bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]")}>
        <Icon aria-hidden className={cn("size-7", opening && "animate-spin motion-reduce:animate-none")} />
      </span>
      <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
        {opening ? "Opening your file" : drop === "ready" ? dropTitle : drop === "rejected" ? rejectedTitle : title}
      </h2>
      {opening ? (
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      ) : (
        <>
          {/* Touch screens cannot drop files. */}
          <p className={cn(secondaryText, "hidden [@media(pointer:fine)]:block")}>Drop it anywhere on this page, or choose it from your device.</p>
          <Button size="lg" onClick={onChoose}>{button}</Button>
          {onSample ? (
            <button
              type="button"
              className="min-h-11 rounded-lg px-3 text-sm font-semibold text-[var(--color-text-primary)] underline underline-offset-4 hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)]"
              onClick={onSample}
            >
              Try a sample PDF
            </button>
          ) : null}
        </>
      )}
      <p className={secondaryText}>{limits}</p>
      <p className={cn(secondaryText, "flex max-w-sm items-start gap-2 text-left")}>
        <ShieldCheck aria-hidden className="mt-1 size-4 shrink-0 text-[var(--color-accent-text)]" />
        <span><strong className="text-[var(--color-text-primary)]">{privacy}</strong> No account or email needed.</span>
      </p>
    </section>
  );
}

/** Something people should know before they go on. */
export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-[var(--color-warning-border,var(--color-border-strong))] bg-[var(--color-warning-bg)] px-3 py-2 text-sm leading-6 text-[var(--color-text-primary)]">{children}</p>;
}

export function Check({ checked, onChange, children, id }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode; id?: string }) {
  return (
    <label className={cn(labelText, "flex min-h-11 items-center gap-2.5")}>
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-5 shrink-0 accent-[var(--color-primary)]" />
      <span className="min-w-0">{children}</span>
    </label>
  );
}
