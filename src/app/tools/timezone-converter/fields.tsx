"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Check, Copy, type LucideIcon } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";

const pickerInputClass =
  "relative cursor-pointer pr-11 font-semibold tabular-nums [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0";

export function Panel({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] p-4 shadow-[var(--shadow-sm)]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black text-[var(--color-text-primary)]">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">{description}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 text-xs text-[var(--color-text-secondary)]">
        <label htmlFor={htmlFor} className="font-semibold">{label}</label>
        {hint ? <span id={`${htmlFor}-hint`}>{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return <p id={id} role="alert" className="text-sm font-semibold text-[var(--color-danger-text)]">{children}</p>;
}

function openNativePicker(input: HTMLInputElement | null) {
  if (!input) return;
  input.focus();
  try {
    input.showPicker?.();
  } catch {
    // Some browsers only allow showPicker() during direct user activation.
  }
}

export function PickerField({
  label,
  accessibleLabel = label,
  type,
  value,
  onChange,
  icon: Icon,
  errorId,
}: {
  label: string;
  /** Fuller name when several fields share a visible label. */
  accessibleLabel?: string;
  type: "date" | "time";
  value: string;
  onChange: (value: string) => void;
  icon: LucideIcon;
  /** Id of the visible error message, when the value is not usable. */
  errorId?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-[var(--color-text-secondary)]">{label}</label>
      <span className="relative block">
        <Input
          ref={inputRef}
          id={id}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onClick={(event) => openNativePicker(event.currentTarget)}
          aria-label={accessibleLabel === label ? undefined : accessibleLabel}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId}
          className={pickerInputClass}
        />
        <button
          type="button"
          aria-label={`Open ${accessibleLabel.toLowerCase()} picker`}
          className={cn(
            "absolute right-1.5 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] transition",
            "hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]",
          )}
          onClick={() => openNativePicker(inputRef.current)}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </button>
      </span>
    </div>
  );
}

/** Copies text and reports what really happened. The shared CopyButton stays silent when the browser refuses. */
export function CopyAction({ text, what, onResult, children, ...props }: Omit<ButtonProps, "onClick" | "leftIcon"> & {
  text: string;
  what: string;
  onResult: (message: string) => void;
}) {
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const copied = copiedText === text;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      onResult(`Copied ${what}.`);
      window.setTimeout(() => setCopiedText(null), 1600);
    } catch {
      setCopiedText(null);
      onResult(`Could not copy ${what}. Your browser blocked clipboard access. Allow it, or use a download in Share & export.`);
    }
  }

  return (
    <Button {...props} disabled={props.disabled || !text} onClick={copy} leftIcon={copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}>
      {copied ? "Copied" : children}
    </Button>
  );
}

export function downloadBlob(filename: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
