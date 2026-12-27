"use client";

import { useState } from "react";
import { Select } from "@/components/ui";
import { DOCX_TYPE } from "@/features/pdf/office";
import { PAPER, type PaperId } from "@/features/pdf/paper";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { DocToolForm } from "@/features/pdf/ui/DocToolForm";
import { checkOfficeSize, officeMessage } from "@/features/pdf/ui/officeErrors";
import { count, Labelled, Notice, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { docxToPdf } from "./docxToPdf";
import { readDocx, type WordFile } from "./readDocx";

export default function WordToPdf() {
  const [paper, setPaper] = useState<PaperId>("a4");
  const [size, setSize] = useState(11);
  return (
    <DocToolForm<WordFile>
      kind="Word file" accept={`.docx,${DOCX_TYPE}`} dropType="application/" limits="One .docx file, up to 25 MB." action="Make PDF"
      open={async (file) => { checkOfficeSize(file); const [document] = await Promise.all([readDocx(file), import("pdf-lib").catch(() => null), loadTextFonts().catch(() => null)]); return document; }}
      run={async ({ details, base, signal, onProgress }) => {
        const [width, height] = PAPER[paper].size;
        const { blob, pages, unknown, skipped } = await docxToPdf(details.blocks, { width, height, margin: 62, size }, signal, onProgress);
        return {
          files: [{ name: `${base}.pdf`, blob }], title: "Your PDF is ready",
          summary: `It has ${count(pages, "page")}. Page breaks will not match Word.${unknown.length ? ` We could not write ${unknown.slice(0, 6).join(" ")}` : ""}${skipped ? ` ${count(skipped, "picture")} could not be added.` : ""}`,
        };
      }}
      explain={officeMessage("Word", ".docx")}
    >
      {({ details }) => (
        <div className="space-y-4">
          {details.missing.length ? <Notice>The PDF will not include: {details.missing.join(", ")}.</Notice> : null}
          <div className={settingsGrid}>
            <Labelled id="word-paper" label="Page size"><Select id="word-paper" value={paper} onChange={(event) => setPaper(event.target.value as PaperId)}>{Object.entries(PAPER).map(([id, { name }]) => <option key={id} value={id}>{name}</option>)}</Select></Labelled>
            <Labelled id="word-size" label="Text size"><Select id="word-size" value={size} onChange={(event) => setSize(Number(event.target.value))}><option value={10}>Small</option><option value={11}>Normal</option><option value={14}>Large</option><option value={18}>Very large</option></Select></Labelled>
          </div>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[var(--color-text-primary)]">Look at the content first</summary>
            <div role="region" aria-label="Content of the Word file" tabIndex={0} className="max-h-96 space-y-2 overflow-auto rounded-lg border border-[var(--color-border-default)] p-3 text-sm leading-6 text-[var(--color-text-primary)]">
              {details.blocks.slice(0, 200).map((block, at) => block.kind === "text" ? <p key={at} dir="auto" className={block.heading ? "text-base font-bold" : ""}>{block.text}</p>
                : block.kind === "table" ? <p key={at} className={secondaryText}>[Table: {count(block.rows.length, "row")}]</p> : block.kind === "image" ? <p key={at} className={secondaryText}>[Picture]</p> : <hr key={at} />)}
            </div>
          </details>
          <p className={secondaryText}>This keeps text, headings, lists, simple tables and pictures. It uses our own font and layout. For an exact copy of the design, save as PDF from Word, Google Docs or LibreOffice.</p>
        </div>
      )}
    </DocToolForm>
  );
}
