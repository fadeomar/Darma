"use client";

import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from "react";

const focusable = "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

type ModalDialogProps = Omit<ComponentPropsWithoutRef<"dialog">, "open" | "onClose"> & {
  onDismiss: () => void;
  initialFocus?: string;
};

export function ModalDialog({ onDismiss, initialFocus, onKeyDown, onClick, ...props }: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const overflow = document.body.style.overflow;
    // Closing returns focus here, but Chromium moves the caret to the start.
    const opener = document.activeElement;
    const field = opener instanceof HTMLTextAreaElement || opener instanceof HTMLInputElement ? opener : null;
    const caret = field && field.selectionStart !== null
      ? [field.selectionStart, field.selectionEnd, field.selectionDirection ?? undefined] as const
      : null;
    dialog.showModal();
    if (initialFocus) dialog.querySelector<HTMLElement>(initialFocus)?.focus();
    document.body.style.overflow = "hidden";

    return () => {
      dialog.close();
      if (field && caret && document.activeElement === field) field.setSelectionRange(...caret);
      document.body.style.overflow = overflow;
    };
  }, [initialFocus]);

  return (
    <dialog
      {...props}
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClose={(event) => {
        // Browsers may skip `cancel` on a repeated Escape and close the dialog
        // themselves. Without this it would vanish while still counted as open.
        if (!event.currentTarget.open) onDismiss();
      }}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) onDismiss();
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || event.key !== "Tab") return;
        const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>(focusable)]
          .filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible");
        const first = tabs[0];
        const last = tabs.at(-1);
        if (event.shiftKey && document.activeElement === first && last) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last && first) {
          event.preventDefault();
          first.focus();
        }
      }}
    />
  );
}
