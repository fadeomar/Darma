import { useId, type ReactNode } from "react";
import { Input, Select } from "@/components/ui";
import { cn } from "@/lib/cn";

/** For labels that wrap a control. An outline stays visible on top of card shadows. */
export const focusWithin =
  "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-primary)]";
export const focusSelf =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";

const labelClass = "block text-sm font-bold text-[var(--color-text-primary)]";
const hintClass = "text-xs leading-5 text-[var(--color-text-secondary)]";

export function RadioCard({ name, value, checked, onSelect, title, children, icon }: {
  name: string; value: string; checked: boolean; onSelect: () => void; title: ReactNode; children?: ReactNode; icon?: ReactNode;
}) {
  const hintId = useId();
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border p-3 transition-colors",
        focusWithin,
        checked
          ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]"
          : "border-[var(--color-border-default)] bg-[var(--color-surface-base)] hover:border-[var(--color-border-strong)]",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onSelect}
        aria-describedby={children ? hintId : undefined}
        className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)] outline-none"
      />
      <span className="min-w-0 flex-1">
        <span className={labelClass}>{title}</span>
      {children ? <span id={hintId} className={cn("mt-0.5 block", hintClass)}>{children}</span> : null}
      </span>
      {icon ? <span className="shrink-0 text-[var(--color-accent-text)]" aria-hidden>{icon}</span> : null}
    </label>
  );
}

export function CheckField({ checked, onChange, label, hint }: {
  checked: boolean; onChange: (checked: boolean) => void; label: ReactNode; hint?: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-sm)]", focusWithin)}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={hint ? id : undefined}
          className="h-5 w-5 shrink-0 accent-[var(--color-primary)] outline-none"
        />
        <span className="text-sm font-semibold text-[var(--color-text-primary)]">{label}</span>
      </label>
      {hint ? <p id={id} className={cn("pl-8", hintClass)}>{hint}</p> : null}
    </div>
  );
}

export function TextField({ label, unit, value, onChange, error, hint, numeric = true, name }: {
  label: string; unit?: string; value: string; onChange: (value: string) => void; error?: string; hint?: ReactNode; numeric?: boolean; name: string;
}) {
  const id = useId();
  const described = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={labelClass}>{label}{unit ? <span className="font-normal"> ({unit})</span> : null}</label>
      <Input
        id={id}
        className="mt-1.5"
        data-field={name}
        inputMode={numeric ? "numeric" : undefined}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
      />
      {error ? <p id={`${id}-error`} className="mt-1 text-xs font-semibold leading-5 text-[var(--color-danger-text)]">{error}</p> : null}
      {hint ? <p id={`${id}-hint`} className={cn("mt-1", hintClass)}>{hint}</p> : null}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, hint }: {
  label: string; value: T; onChange: (value: T) => void; options: Array<{ value: T; label: string; disabled?: boolean }>; hint?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <Select id={id} className="mt-1.5" value={value} onChange={(event) => onChange(event.target.value as T)} aria-describedby={hint ? `${id}-hint` : undefined}>
        {options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </Select>
      {hint ? <p id={`${id}-hint`} className={cn("mt-1", hintClass)}>{hint}</p> : null}
    </div>
  );
}
