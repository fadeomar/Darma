"use client";

import { Download, FolderOpen, History, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { downloadTextFile } from "@/features/tools/export/downloadText";
import { formatBmi, formatHeight, formatWeight } from "./bmi";
import { Disclosure } from "./Disclosure";
import { Feedback, type Message } from "./Feedback";
import { HISTORY_LIMIT, entryCategory, entryWeightKg, historyToCsv, type HistoryEntry } from "./history";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function SavedResults({
  entries,
  onRestore,
  onDelete,
  onClear,
  onImport,
}: {
  entries: HistoryEntry[];
  onRestore: (entry: HistoryEntry) => void;
  onDelete: (id: string) => boolean;
  onClear: () => boolean;
  onImport: (file: File) => Promise<Message>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [imported, setImported] = useState<Message | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const introRef = useRef<HTMLParagraphElement>(null);

  const failed = "Your browser would not change the saved results. Please try again.";

  function finish(ok: boolean, text: string) {
    setMessage({ ok, text: ok ? text : failed });
    // The button that was used may be gone, so give focus a sensible home.
    introRef.current?.focus();
  }

  const change = entries.length > 1 ? Number((entries[0].bmi - entries[1].bmi).toFixed(1)) : null;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 lg:col-span-2 lg:grid-cols-2 lg:gap-x-6">
      <Disclosure
        icon={History}
        title={`Saved results (${entries.length})`}
        hint="Only results you choose to save, kept in this browser"
      >
        <p ref={introRef} tabIndex={-1} className="text-sm leading-6 text-[var(--color-text-secondary)] outline-none">
          {entries.length
            ? `Stored only in this browser. Anyone who uses it can see them. The latest ${HISTORY_LIMIT} are kept. Categories assume age 20 or over, because age is not saved.`
            : "Nothing saved yet. After you calculate, you can choose to save the result in this browser."}
        </p>
        <Feedback message={message} className="mt-2" />
        {change !== null ? (
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            {change === 0
              ? "The latest BMI is the same as the one saved before it."
              : `The latest BMI is ${Math.abs(change)} ${change > 0 ? "higher" : "lower"} than the one saved before it.`}
          </p>
        ) : null}
        {entries.length ? (
          <>
            <ul className="mt-3 divide-y divide-[var(--color-border-subtle)] border-y border-[var(--color-border-subtle)]">
              {entries.map((entry) => {
                const when = formatDate(entry.createdAt);
                return (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0 text-sm">
                      <p className="font-bold text-[var(--color-text-primary)]">
                        BMI {formatBmi(entry.bmi)}, {entryCategory(entry)}
                      </p>
                      <p className="text-[var(--color-text-secondary)]">
                        {formatHeight(entry.heightCm, entry.system)}, {formatWeight(entryWeightKg(entry), entry.system)}
                      </p>
                      <p className="text-xs text-[var(--color-text-secondary)]"><time dateTime={entry.createdAt}>{when}</time></p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="md" variant="outline" onClick={() => onRestore(entry)} aria-label={`Use again: measurements from ${when}`}>
                        Use again
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-11 w-11"
                        aria-label={`Delete result from ${when}`}
                        onClick={() => finish(onDelete(entry.id), "Result deleted.")}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="md"
                variant="secondary"
                leftIcon={<Download className="h-4 w-4" aria-hidden />}
                onClick={() => downloadTextFile({ filename: "bmi-saved-results.csv", content: historyToCsv(entries), mimeType: "text/csv;charset=utf-8" })}
              >
                Download list
              </Button>
              <Button size="md" variant="outline" onClick={() => setConfirming(true)}>Delete all</Button>
            </div>
          </>
        ) : null}
      </Disclosure>

      <Disclosure icon={FolderOpen} title="Open a measurements file" hint="A .json file you downloaded here before">
        <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
          The file is read in your browser and is not uploaded. It replaces the measurements in the form.
        </p>
        <Button className="mt-3" size="md" variant="secondary" leftIcon={<Upload className="h-4 w-4" aria-hidden />} onClick={() => fileRef.current?.click()}>
          Choose file
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="Measurements file"
          className="hidden"
          onChange={(event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            if (file) void onImport(file).then(setImported);
            input.value = "";
          }}
        />
        <Feedback message={imported} className="mt-3" />
      </Disclosure>

      {confirming ? (
        <ModalDialog
          aria-labelledby="bmi-delete-title"
          onDismiss={() => setConfirming(false)}
          initialFocus="[data-cancel]"
          className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-5 text-[var(--color-text-primary)] backdrop:bg-black/50"
        >
          <h2 id="bmi-delete-title" className="text-lg font-bold">Delete all saved results?</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
            This removes {entries.length === 1 ? "1 result" : `${entries.length} results`} from this browser. You cannot undo it.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button data-cancel variant="secondary" onClick={() => setConfirming(false)}>Keep them</Button>
            <Button
              variant="danger"
              onClick={() => {
                const ok = onClear();
                setConfirming(false);
                window.setTimeout(() => finish(ok, "All saved results deleted."));
              }}
            >
              Delete all
            </Button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
