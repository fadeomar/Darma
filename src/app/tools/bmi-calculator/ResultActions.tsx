"use client";

import { Check, Copy, FileJson, FileSpreadsheet, FileText, FolderArchive, Printer, Save } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { downloadTextFile } from "@/features/tools/export/downloadText";
import { Disclosure } from "./Disclosure";
import { Feedback, type Message } from "./Feedback";
import "./print.css";
import {
  buildCsv,
  buildMarkdown,
  buildPack,
  buildProjectJson,
  buildSummary,
  explanations,
  resultLimits,
  resultRows,
  type Assessment,
} from "./report";

const FORMATS = [
  { id: "md", icon: FileText, label: "Report", detail: "Text you can read anywhere (.md)" },
  { id: "csv", icon: FileSpreadsheet, label: "Spreadsheet", detail: "For Excel or Google Sheets (.csv)" },
  { id: "json", icon: FileJson, label: "Measurements file", detail: "Open it here again later (.json)" },
  { id: "zip", icon: FolderArchive, label: "Everything", detail: "All three, plus method and sources (.zip)" },
] as const;

export function ResultActions({
  assessment: a,
  saved,
  onSave,
}: {
  assessment: Assessment;
  saved: boolean;
  onSave: () => Message;
}) {
  const [message, setMessage] = useState<Message | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(buildSummary(a));
      setMessage({ ok: true, text: "Summary copied." });
    } catch {
      setMessage({ ok: false, text: "Your browser blocked copying. You can download the report instead." });
    }
  }

  async function download(format: (typeof FORMATS)[number]["id"]) {
    try {
      if (format === "md") {
        downloadTextFile({ filename: "bmi-result.md", content: buildMarkdown(a), mimeType: "text/markdown;charset=utf-8" });
      } else if (format === "csv") {
        downloadTextFile({ filename: "bmi-result.csv", content: buildCsv(a), mimeType: "text/csv;charset=utf-8" });
      } else if (format === "json") {
        downloadTextFile({ filename: "bmi-measurements.json", content: buildProjectJson(a), mimeType: "application/json;charset=utf-8" });
      } else {
        // Loaded only when asked for: most visits never need it.
        const { default: JSZip } = await import("jszip");
        const zip = new JSZip();
        for (const [name, content] of Object.entries(buildPack(a))) zip.file(name, content);
        downloadBlobFile({ blob: await zip.generateAsync({ type: "blob" }), filename: "bmi-result.zip" });
      }
      setMessage({ ok: true, text: "Download started. The file contains your measurements." });
    } catch {
      setMessage({ ok: false, text: "The download could not be created. Please try again." });
    }
  }

  return (
    <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-4">
      <div className={cn("grid grid-cols-[1.35fr_1fr] gap-2", a.category && "sm:grid-cols-[1.4fr_1.2fr_1fr]")}>
        {a.category ? (
          <Button size="md" variant="soft" className="col-span-2 px-2 sm:col-span-1" disabled={saved} leftIcon={saved ? <Check className="h-4 w-4" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />} onClick={() => setMessage(onSave())}>
            {saved ? "Saved" : "Save on this device"}
          </Button>
        ) : null}
        <Button size="md" variant="secondary" className="px-2" leftIcon={<Copy className="h-4 w-4" aria-hidden />} onClick={() => void copy()}>
          Copy summary
        </Button>
        <Button size="md" variant="secondary" className="px-2" leftIcon={<Printer className="h-4 w-4" aria-hidden />} onClick={() => window.print()}>
          Print
        </Button>
      </div>
      <Feedback message={message} />
      {!a.category ? (
        <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
          Results without an adult category are not added to saved results. You can still copy, print or download them.
        </p>
      ) : null}
      <Disclosure title="Download" hint="Files contain your measurements, so take care where you keep them">
        <ul className="grid gap-2 sm:grid-cols-2">
          {FORMATS.map(({ id, icon: Icon, label, detail }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => void download(id)}
                className="flex h-full min-h-14 w-full items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] px-3 py-2 text-left hover:bg-[var(--color-control-hover)] focus-visible:[box-shadow:var(--focus-ring)]"
              >
                <Icon className="h-5 w-5 shrink-0 text-[var(--color-accent-text)]" aria-hidden />
                <span>
                  <span className="block text-sm font-bold text-[var(--color-text-primary)]">{label}</span>{" "}
                  <span className="block text-xs leading-5 text-[var(--color-text-secondary)]">{detail}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Disclosure>
      {createPortal(
        <div className="bmi-print-area" aria-hidden>
          <p className="bmi-print-title">BMI result</p>
          <p>{new Date().toLocaleDateString(undefined, { dateStyle: "long" })}</p>
          <table>
            <tbody>
              {resultRows(a).map(([label, value]) => (
                <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>
              ))}
            </tbody>
          </table>
          {[...explanations(a), ...resultLimits(a)].map((text) => <p key={text}>{text}</p>)}
        </div>,
        document.body,
      )}
    </div>
  );
}
