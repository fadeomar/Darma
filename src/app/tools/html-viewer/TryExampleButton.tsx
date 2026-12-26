"use client";

import { ArrowRight } from "lucide-react";
import { TRY_EXAMPLE_EVENT, type ExampleId } from "./examples";

/** Loads an example into the tool from the use cases further down the page. */
export function TryExampleButton({ example, label }: { example: ExampleId; label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent<ExampleId>(TRY_EXAMPLE_EVENT, { detail: example }))}
      className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start rounded-[var(--radius-sm)] text-sm font-bold text-[var(--color-primary-text-strong)] underline-offset-4 hover:underline focus:outline-none focus-visible:shadow-[var(--focus-ring)]"
    >
      Try example<span className="sr-only">: {label}</span> <ArrowRight aria-hidden className="size-4" />
    </button>
  );
}
