"use client";

import { useId, type ReactNode } from "react";

import { Button } from "@/components/ui";
import { ModalDialog } from "@/components/ui/ModalDialog";

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  danger = false,
  busy = false,
  confirmDisabled = false,
  extraAction,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  confirmDisabled?: boolean;
  extraAction?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  return (
    <ModalDialog
      aria-labelledby={titleId}
      onDismiss={() => {
        if (!busy) onCancel();
      }}
      initialFocus="[data-dialog-cancel]"
      className="m-auto max-h-[85dvh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-5 text-[var(--color-text-primary)] shadow-[var(--shadow-card)] backdrop:bg-black/50"
    >
      <h2 id={titleId} className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-6 text-[var(--color-text-secondary)]">{children}</div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button data-dialog-cancel="" variant="outline" size="sm" onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
        {extraAction}
        <Button variant={danger ? "danger" : "primary"} size="sm" loading={busy} disabled={confirmDisabled} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </ModalDialog>
  );
}
