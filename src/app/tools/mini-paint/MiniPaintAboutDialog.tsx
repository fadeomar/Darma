"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

function getEditor() {
  return document.querySelector<HTMLIFrameElement>('iframe[title="miniPaint image editor"]');
}

export default function MiniPaintAboutDialog({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openedFromEditor = useRef(false);

  useEffect(() => {
    const openFromEditor = (event: MessageEvent) => {
      const editor = getEditor();
      if (event.origin !== window.location.origin || !editor?.contentWindow || event.source !== editor.contentWindow
        || event.data?.type !== "darma:minipaint-about") return;
      const dialog = dialogRef.current;
      if (!dialog || dialog.open) return;
      openedFromEditor.current = true;
      dialog.showModal();
    };
    window.addEventListener("message", openFromEditor);
    return () => window.removeEventListener("message", openFromEditor);
  }, []);

  function returnFocus() {
    if (!openedFromEditor.current) return;
    openedFromEditor.current = false;
    const editor = getEditor();
    editor?.focus();
    editor?.contentDocument?.querySelector<HTMLElement>("[data-darma-help-menu]")?.focus();
  }

  return (
    <dialog
      ref={dialogRef}
      id="minipaint-about"
      aria-labelledby="minipaint-about-heading"
      onClose={returnFocus}
      className="m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-xl overflow-auto rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-5 text-[var(--color-text-primary)] shadow-2xl backdrop:bg-black/60 sm:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="minipaint-about-heading" className="text-xl font-bold">About miniPaint</h2>
        <button type="button" aria-label="Close about miniPaint" autoFocus onClick={() => dialogRef.current?.close()} className="rounded-lg p-2 hover:bg-[var(--color-control-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div className="mt-4 space-y-5 text-sm leading-6">{children}</div>
    </dialog>
  );
}
