"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownUp, ArrowRight, BookOpen, Combine, Contrast, Copy, Crop, FileCode, FileImage, FileMinus, FileOutput, FilePlus, FileSpreadsheet, FileText,
  GitCompare, Hash, Highlighter, ImageDown, ImageIcon, ImagePlus, Images, Info, Layers, LayoutGrid, ListPlus, LockKeyhole, LockKeyholeOpen, Paperclip, PenLine, PenTool,
  RotateCw, Scaling, ScanText, Shrink, Split, Stamp, Table, TextCursorInput, Trash2, Type, type LucideIcon,
} from "lucide-react";
import { Input } from "@/components/ui";
import { findServices, serviceHref, type PdfIcon } from "./services";

const ICONS: Record<PdfIcon, LucideIcon> = {
  merge: Combine, split: Split, order: ArrowDownUp, rotate: RotateCw, remove: Trash2, extract: FileOutput, duplicate: Copy, sheets: LayoutGrid, crop: Crop, resize: Scaling, blank: FileMinus, "new-page": FilePlus,
  text: Type, image: ImagePlus, draw: PenTool, highlight: Highlighter, numbers: Hash, stamp: Stamp, sign: PenLine, form: TextCursorInput, build: ListPlus, flatten: Layers,
  "to-image": ImageDown, "to-text": FileText, "to-word": FileText, "to-excel": Table, pictures: Images, "from-image": FileImage, "from-text": FileText, "from-word": FileText, "from-excel": FileSpreadsheet, "from-html": FileCode,
  smaller: Shrink, grey: Contrast, scan: ScanText, photo: ImageIcon, lock: LockKeyhole, unlock: LockKeyholeOpen, details: Info, clip: Paperclip, compare: GitCompare, read: BookOpen,
};

export function PdfCenter() {
  const [query, setQuery] = useState("");
  const groups = findServices(query);
  const found = groups.reduce((sum, group) => sum + group.services.length, 0);
  return (
    <div className="space-y-8">
      <div className="max-w-xl space-y-1.5">
        <label htmlFor="pdf-center-search" className="text-base font-bold text-[var(--color-text-primary)]">What do you need to do?</label>
        <Input id="pdf-center-search" type="search" autoComplete="off" placeholder="For example, merge, word or password" value={query} onChange={(event) => setQuery(event.target.value)} />
        <p role="status" className={query.trim() ? "text-sm text-[var(--color-text-secondary)]" : "sr-only"}>
          {!query.trim() ? "" : found ? `${found} ${found === 1 ? "tool" : "tools"} found.` : "No tool matches that. Try another word, or clear the search to see them all."}
        </p>
      </div>
      {groups.map((group) => (
        <section key={group.title} aria-labelledby={`pdf-${group.title.replace(/\W/g, "-")}`}>
          <h2 id={`pdf-${group.title.replace(/\W/g, "-")}`} className="text-xl font-bold text-[var(--color-text-primary)]">{group.title}</h2>
          <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.services.map((service) => {
              const Icon = ICONS[service.icon];
              return (
              <li key={service.title}>
                <Link
                  href={serviceHref(service)}
                  className="group flex h-full items-start gap-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4 transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)] motion-reduce:transition-none"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]"><Icon aria-hidden className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-[var(--color-text-primary)]">{service.title}</span>{" "}
                    <span className="mt-0.5 block text-sm leading-6 text-[var(--color-text-secondary)]">{service.description}</span>
                    {service.tool === "pdf-page-organizer" ? <span className="mt-1 block text-xs font-semibold text-[var(--color-text-secondary)]">Opens PDF Studio</span> : null}
                  </span>
                  <ArrowRight aria-hidden className="mt-1 size-4 shrink-0 text-[var(--color-text-secondary)] group-hover:text-[var(--color-primary-text-strong)]" />
                </Link>
              </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
