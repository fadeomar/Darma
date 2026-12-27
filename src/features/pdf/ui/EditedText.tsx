"use client";

import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { Button, CopyButton, Textarea } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { labelText, secondaryText } from "./parts";

export type TextPart = { id: string; title: string; text: string; note?: string };

export const joinParts = (parts: TextPart[], marked: boolean) => `${parts.map(({ title, text }) => marked ? `--- ${title} ---\n${text}` : text).filter((text) => text.trim()).join("\n\n")}\n`;

/** Text people can correct before they copy or save it. */
export function EditedText({ parts: first, fileName, marked, children }: { parts: TextPart[]; fileName: string; marked: boolean; children?: (parts: TextPart[]) => ReactNode }) {
  const [parts, setParts] = useState(first);
  const all = joinParts(parts, marked);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={all} variant="secondary">Copy text</CopyButton>
        <Button variant="secondary" leftIcon={<Download aria-hidden className="size-4" />} onClick={() => downloadBlobFile({ blob: new Blob([all], { type: "text/plain;charset=utf-8" }), filename: fileName })}>Download text (TXT)</Button>
        {children?.(parts)}
      </div>
      {parts.map((part, at) => (
        <div key={part.id} className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={`text-part-${at}`} className={labelText}>{part.title}</label>
            {parts.length > 1 ? <CopyButton size="sm" variant="secondary" text={part.text}>Copy<span className="sr-only"> {part.title.toLowerCase()}</span></CopyButton> : null}
          </div>
          {part.note ? <p className={secondaryText}>{part.note}</p> : null}
          <Textarea id={`text-part-${at}`} dir="auto" rows={parts.length > 1 ? 8 : 14} value={part.text} onChange={(event) => setParts(parts.map((item) => item.id === part.id ? { ...item, text: event.target.value } : item))} />
        </div>
      ))}
    </div>
  );
}
