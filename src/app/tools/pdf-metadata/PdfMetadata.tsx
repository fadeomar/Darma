"use client";

import { useState } from "react";
import { Input } from "@/components/ui";
import type { OpenPdf } from "@/features/pdf/pdfFile";
import { PdfToolForm } from "@/features/pdf/ui/PdfToolForm";
import { Choices, Labelled, labelText, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { FIELDS, saveDetails, type Details } from "./metadata";

const EMPTY: Details = { title: "", author: "", subject: "", keywords: "" };

/** PDF dates look like D:20261226101500+02'00'. */
function readDate(value: unknown) {
  const match = typeof value === "string" ? /^D:(\d{4})(\d{2})?(\d{2})?/.exec(value) : null;
  return match ? [match[1], match[2], match[3]].filter(Boolean).join("-") : "";
}

async function inspect({ document }: OpenPdf) {
  const [{ info }, attachments, page] = await Promise.all([document.getMetadata(), document.getAttachments(), document.getPage(1)]);
  const read = info as Record<string, unknown>;
  const text = (key: string) => typeof read[key] === "string" ? read[key] as string : "";
  const { width, height } = page.getViewport({ scale: 1 });
  const mm = (points: number) => Math.round(points / 72 * 25.4);
  return {
    fields: { title: text("Title"), author: text("Author"), subject: text("Subject"), keywords: text("Keywords") } satisfies Details,
    facts: [
      ["Made with", [text("Creator"), text("Producer")].filter(Boolean).join(", ")],
      ["Created", readDate(read.CreationDate)],
      ["Changed", readDate(read.ModDate)],
      ["PDF version", text("PDFFormatVersion")],
      ["First page size", `${mm(width)} by ${mm(height)} mm`],
      ["Form fields", read.IsAcroFormPresent || read.IsXFAPresent ? "Yes" : "No"],
      ["Attached files", attachments ? String(Object.keys(attachments).length || "Yes") : "None"],
    ].filter(([, value]) => value) as Array<[string, string]>,
  };
}

export default function PdfMetadata() {
  const [mode, setMode] = useState<"remove" | "edit">("remove");
  const [fields, setFields] = useState<Details>(EMPTY);
  return (
    <PdfToolForm
      action="Save new PDF"
      inspect={async (pdf) => {
        const found = await inspect(pdf);
        setFields(found.fields);
        return found;
      }}
      run={async ({ file, base }) => {
        const blob = await saveDetails(await file.arrayBuffer(), mode === "edit" ? fields : {});
        return {
          files: [{ name: `${base}-${mode === "edit" ? "details" : "clean"}.pdf`, blob }],
          title: "Your PDF is ready",
          summary: mode === "edit" ? "It has the details you entered and no others." : "The document details have been removed. Names on the pages, in comments or in attached files are still there.",
        };
      }}
    >
      {({ details }) => (
        <div className="space-y-5">
          <div>
            <h3 className={labelText}>Details in this file</h3>
            <dl className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-2 sm:grid-cols-2">
              {[...FIELDS.map(([key, label]) => [label, details.fields[key] || "None"]), ...details.facts].map(([label, value]) => (
                <div key={label} className="flex min-w-0 flex-wrap gap-x-2 text-sm leading-6">
                  <dt className="text-[var(--color-text-secondary)]">{label}:</dt>
                  <dd className="min-w-0 break-words font-semibold text-[var(--color-text-primary)]"><bdi>{value}</bdi></dd>
                </div>
              ))}
            </dl>
          </div>
          <Choices legend="What to do" name="metadata-mode" value={mode} options={[{ value: "remove", title: "Remove all details", help: "Takes out the title, names, dates and the program used." }, { value: "edit", title: "Change the details", help: "Keeps only what you enter below." }]} onChange={(value) => setMode(value)} />
          {mode === "edit" ? (
            <div className={settingsGrid}>
              {FIELDS.map(([key, label]) => (
                <Labelled key={key} id={`metadata-${key}`} label={label}>
                  <Input id={`metadata-${key}`} dir="auto" autoComplete="off" maxLength={500} value={fields[key]} onChange={(event) => setFields((current) => ({ ...current, [key]: event.target.value }))} />
                </Labelled>
              ))}
            </div>
          ) : <p className={secondaryText}>The new file will not show who made it or when.</p>}
        </div>
      )}
    </PdfToolForm>
  );
}
