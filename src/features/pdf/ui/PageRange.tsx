"use client";

import { InlineError, Input } from "@/components/ui";
import { parsePageRange } from "../pageRange";
import { SettingError } from "./PdfToolForm";
import { Labelled } from "./parts";

export const everyPage = (pageCount: number) => Array.from({ length: pageCount }, (_, index) => index + 1);

/** Page numbers from 1. Empty means every page. */
export function readPages(range: string, pageCount: number, id: string) {
  if (!range.trim()) return everyPage(pageCount);
  const pages = parsePageRange(range, pageCount);
  if (!pages) throw new SettingError(`Enter pages from 1 to ${pageCount}, such as 1, 3-5, or leave it empty.`, id);
  return pages.map((index) => index + 1);
}

export function PageRange({ id, value, error, onChange }: { id: string; value: string; error?: { field: string; message: string } | null; onChange: (value: string) => void }) {
  const message = error?.field === id ? error.message : undefined;
  return (
    <Labelled id={id} label="Pages" help="Leave empty for every page. For example 1, 3-5.">
      <Input id={id} dir="ltr" autoComplete="off" value={value} aria-describedby={`${id}-help ${id}-error`} aria-invalid={Boolean(message)} onChange={(event) => onChange(event.target.value)} />
      <InlineError id={`${id}-error`}>{message}</InlineError>
    </Labelled>
  );
}
