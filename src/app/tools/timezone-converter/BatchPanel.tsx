"use client";

import { memo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Field } from "./fields";
import { MAX_BATCH_CHARS, MAX_BATCH_ROWS } from "./timezone";
import type { BatchPart, BatchTimezoneRow, ClockFormat } from "./types";

export function dayShiftLabel(dayDiff: number) {
  if (dayDiff === 0) return "Same day";
  const days = Math.abs(dayDiff) === 1 ? "day" : "days";
  return `${Math.abs(dayDiff)} ${days} ${dayDiff > 0 ? "later" : "earlier"}`;
}

const ROWS_SHOWN = 100;

const needsReview = (row: BatchTimezoneRow) => !row.ok || Boolean(row.ambiguous && !row.dstChoice);

function rowStatus(row: BatchTimezoneRow) {
  if (!row.ok) return "Needs fixing";
  if (row.ambiguous) return row.dstChoice ? `Converted (${row.dstChoice} time)` : "Time occurs twice, earlier used";
  return "Converted";
}

const BatchRow = memo(function BatchRow({ row, clockFormat, onChoose }: {
  row: BatchTimezoneRow;
  clockFormat: ClockFormat;
  onChoose: (line: number, choice: "earlier" | "later") => void;
}) {
  // Results are only added to the page once a row is opened. 500 rows by 32 cities would stall a phone.
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)} className="rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-3">
      <summary className="cursor-pointer rounded-[var(--radius-sm)] p-1 text-sm focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]">
        <span className="break-words font-semibold">Line {row.line}: {row.label || row.raw.trim().slice(0, 120)}</span>
        <span className={needsReview(row) ? "text-[var(--color-warning-text)]" : "text-[var(--color-text-secondary)]"}> · {rowStatus(row)}</span>
      </summary>
      {open ? (
        <div className="mt-2 space-y-2 text-xs">
          {row.ok ? (
            <p className="break-words text-[var(--color-text-secondary)]">{row.dateValue} {row.timeValue} {row.sourceZone} is {row.iso?.slice(0, 16).replace("T", " ")} UTC</p>
          ) : (
            <>
              <p className="break-all font-mono text-[var(--color-text-secondary)]">{row.raw.trim().slice(0, 300)}</p>
              <p className="break-words font-semibold text-[var(--color-danger-text)]">{row.error}</p>
            </>
          )}
          {row.ambiguous ? (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Which time for line ${row.line}`}>
              <span>The clocks go back, so this time occurs twice. Use the:</span>
              {(["earlier", "later"] as const).map((choice, index) => (
                <Button key={choice} size="sm" variant={row.dstChoice === choice ? "soft" : "secondary"} aria-pressed={row.dstChoice === choice} onClick={() => onChoose(row.line, choice)}>
                  {choice === "earlier" ? "Earlier" : "Later"} ({row.alternatives?.at(index ? -1 : 0)?.slice(11, 16)} UTC)
                </Button>
              ))}
            </div>
          ) : null}
          {row.conversions.length ? (
            <ul className="space-y-2">
              {row.conversions.map((conversion) => (
                <li key={conversion.zone} className="grid gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] p-2 sm:grid-cols-2">
                  <span className="break-words"><strong>{conversion.city}</strong> <span className="break-all font-mono text-[var(--color-text-secondary)]">{conversion.zone}</span></span>
                  <span>{conversion.date} · <strong>{clockFormat === "24" ? conversion.time24 : conversion.time}</strong> · {conversion.offset} · {dayShiftLabel(conversion.dayDiff)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </details>
  );
});

export function BatchPanel({ input, onInput, rows, parts, partIndex, onPart, pending, clockFormat, onExample, onExport, onChoose }: {
  input: string;
  onInput: (value: string) => void;
  rows: BatchTimezoneRow[];
  parts: BatchPart[];
  partIndex: number;
  onPart: (index: number) => void;
  pending: boolean;
  clockFormat: ClockFormat;
  onExample: () => void;
  onExport: () => void;
  onChoose: (line: number, choice: "earlier" | "later") => void;
}) {
  const [reviewOnly, setReviewOnly] = useState(false);
  const [shown, setShown] = useState(ROWS_SHOWN);
  const reviewCount = rows.filter(needsReview).length;
  const filtering = reviewOnly && reviewCount > 0;
  const visible = filtering ? rows.filter(needsReview) : rows;
  const total = parts.reduce((sum, part) => sum + part.rowCount, 0);
  return (
    <div className="space-y-4 p-4">
      <div className="space-y-1 text-sm text-[var(--color-text-secondary)]">
        <p>Put one event on each line. Every event is converted for all the cities you chose.</p>
        <p id="tz-batch-format"><code className="break-words rounded bg-[var(--color-surface-subtle)] px-1.5 py-0.5 text-xs">Label | YYYY-MM-DD HH:mm Area/City</code> You can also paste label, date and time, and zone from a spreadsheet.</p>
      </div>
      <Field label="Batch schedule" htmlFor="tz-batch-input">
        <Textarea id="tz-batch-input" aria-describedby="tz-batch-format tz-batch-limit" variant="editor" spellCheck={false} className="min-h-40 font-mono text-sm" value={input} onChange={(event) => onInput(event.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={onExample}>Load example</Button>
        <Button size="sm" variant="ghost" onClick={() => onInput("")} disabled={!input}>Clear batch</Button>
        <Button size="sm" variant="secondary" onClick={onExport} disabled={pending || !rows.length}>Export batch</Button>
      </div>
      <p id="tz-batch-limit" className="text-xs text-[var(--color-text-secondary)]">Up to {MAX_BATCH_ROWS} events or {MAX_BATCH_CHARS.toLocaleString("en-GB")} characters are converted at a time. Longer schedules are split into parts. Lines that cannot be read stay in the list and the export.</p>
      {parts.length > 1 ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] p-3">
          <Field label="Part to convert and export" htmlFor="tz-batch-part">
            <Select id="tz-batch-part" value={String(partIndex)} onChange={(event) => onPart(Number(event.target.value))}>
              {parts.map((part, index) => <option key={part.firstLine} value={index}>Part {index + 1} of {parts.length}: lines {part.firstLine} to {part.lastLine}</option>)}
            </Select>
          </Field>
          <p className="mt-2 text-xs text-[var(--color-info-text)]">This schedule has {total.toLocaleString("en-GB")} events. Results and downloads cover the selected part only, so export each part in turn.</p>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm font-semibold">
          {pending ? "Updating results…" : rows.length ? `${rows.length} ${rows.length === 1 ? "event" : "events"}: ${rows.filter((row) => row.ok).length} converted, ${reviewCount} to review` : "No events yet. Paste a schedule or load the example."}
        </p>
        {reviewCount ? <Button size="sm" variant={filtering ? "soft" : "secondary"} aria-pressed={filtering} onClick={() => setReviewOnly((value) => !value)}>Show only events to review</Button> : null}
      </div>
      <div className={pending ? "space-y-2 opacity-60" : "space-y-2"} aria-busy={pending}>
        {visible.slice(0, shown).map((row) => <BatchRow key={row.line} row={row} clockFormat={clockFormat} onChoose={onChoose} />)}
      </div>
      {visible.length > shown ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>Showing {shown} of {visible.length} events. Exports include them all.</span>
          <Button size="sm" variant="secondary" onClick={() => setShown((value) => value + ROWS_SHOWN)}>Show {Math.min(ROWS_SHOWN, visible.length - shown)} more</Button>
        </div>
      ) : null}
    </div>
  );
}
