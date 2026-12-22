"use client";

import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export default function MiniPaintAboutDialog({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-controls="minipaint-about"
        onClick={() => dialogRef.current?.showModal()}
        className="fixed bottom-2 left-1/2 z-10 -translate-x-1/2 rounded-full border border-neutral-500 bg-neutral-900 px-3 py-2 text-xs font-semibold text-white shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white min-[701px]:bottom-auto min-[701px]:left-auto min-[701px]:right-2 min-[701px]:top-0.5 min-[701px]:translate-x-0 min-[701px]:py-1"
      >
        About miniPaint
      </button>
      <dialog
        ref={dialogRef}
        id="minipaint-about"
        aria-labelledby="minipaint-about-heading"
        onClose={() => triggerRef.current?.focus()}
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
    </>
  );
}
