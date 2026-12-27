const base = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-default disabled:opacity-50 aria-disabled:cursor-default aria-disabled:opacity-50";

export const editorButton = `${base} border-[var(--color-border-default)] bg-[var(--color-surface-base)] text-[var(--color-text-primary)] hover:bg-[var(--color-control-hover)]`;
export const editorPrimary = `${base} border-transparent bg-[var(--color-primary)] text-[var(--color-primary-text)] hover:bg-[var(--color-primary-hover)]`;
export const editorDanger = `${base} border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] hover:border-[var(--color-danger)]`;
/** Selected state for toggle buttons: border, tint and weight, so it is not colour alone. */
export const pressed = "aria-pressed:border-2 aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary-soft)] aria-pressed:text-[var(--color-primary-text-strong)]";
export const editorInput = "min-h-11 w-full min-w-0 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-3 text-base";
export const editorHint = "text-xs leading-5 text-[var(--color-text-secondary)]";
