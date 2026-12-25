"use client";

import { useId, type ReactNode } from "react";

/** Like the shared Field, but ties the label, help and error to the control for screen readers. */
export function LabelledField({
  label,
  help,
  error,
  required,
  children,
}: {
  label: string;
  help?: ReactNode;
  error?: string;
  required?: boolean;
  children: (control: { id: string; "aria-describedby"?: string; "aria-invalid"?: true; "aria-required"?: true }) => ReactNode;
}) {
  const id = useId();
  const describedBy = [help ? `${id}-help` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--color-text-primary)]">
        {label}
        {required ? <span className="font-normal text-[var(--color-text-tertiary)]"> (needed to publish)</span> : null}
      </label>
      {help ? <p id={`${id}-help`} className="text-xs leading-5 text-[var(--color-text-tertiary)]">{help}</p> : null}
      {children({
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
        "aria-required": required || undefined,
      })}
      {error ? <p id={`${id}-error`} className="text-xs font-semibold leading-5 text-[var(--color-danger-text)]">{error}</p> : null}
    </div>
  );
}
