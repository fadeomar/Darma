"use client";

import { useMemo, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { downloadText } from "../_shared/clientUtils";
import { notificationState } from "./alerts";
import { moveFocus, type ConfirmRequest } from "./dialogs";
import { DEFAULT_FILTER, entryDay, filterHistory, focusByDay, formatMinutes, resolveRange, summarize, type DayTotal, type HistoryFilter, type RangeId } from "./reports";
import { remainingMsAt } from "./session";
import { MAX_HISTORY } from "./storage";
import type { PomodoroState } from "./store";
import { buildJavaScriptTimerStarter, buildPomodoroChecks, buildPomodoroMarkdown, buildPomodoroReport, historyToCsv, PHASE_LABEL } from "./timer";
import { getPomodoroStore } from "./usePomodoro";

const PAGE = 20;
const dayDate = (key: string) => new Date(`${key}T12:00:00`);
const longDay = (key: string) => new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(dayDate(key));
const time = (iso: string) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(iso));

function FocusChart({ totals, unit }: { totals: DayTotal[]; unit: "day" | "week" }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...totals.map((day) => day.minutes));
  const top = highest <= 60 ? Math.max(10, Math.ceil(highest / 10) * 10) : Math.ceil(highest / 60) * 60;
  const labelEvery = Math.ceil(totals.length / 7);
  const label = (key: string) => (unit === "week" ? `Week from ${longDay(key)}` : longDay(key));
  const shown = active === null ? null : totals[active];
  return (
    <figure className="mt-4">
      <figcaption className="flex min-h-6 flex-wrap justify-between gap-x-4 text-sm">
        <span className="font-semibold">Focus time by {unit}</span>
        <span data-testid="pomo-chart-detail">{shown ? `${label(shown.key)}: ${formatMinutes(shown.minutes)}, ${shown.sessions} session${shown.sessions === 1 ? "" : "s"}` : ""}</span>
      </figcaption>
      <div role="img" aria-label={`Bar chart of focus time by ${unit}. The highest is ${formatMinutes(highest)}. The table below has every value.`} className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-xs text-[var(--color-text-secondary)]" onPointerLeave={() => setActive(null)}>
        <div className="flex h-36 flex-col justify-between text-right leading-none"><span>{formatMinutes(top)}</span><span>0</span></div>
        <div className="flex h-36 gap-[2px] border-b border-t border-b-[var(--color-border-strong)] border-t-[var(--color-border-subtle)]">
          {totals.map((day, index) => (
            <div key={day.key} className={`flex h-full min-w-0 flex-1 items-end justify-center ${active === index ? "bg-[var(--color-control-hover)]" : ""}`} onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}>
              {day.minutes ? <div className="pomo-bar w-full max-w-6 rounded-t" style={{ height: `max(3px, ${(day.minutes / top) * 100}%)` }} /> : null}
            </div>
          ))}
        </div>
        <span />
        <div className="flex gap-[2px] pt-1">
          {totals.map((day, index) => <span key={day.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">{index % labelEvery === 0 ? new Intl.DateTimeFormat(undefined, totals.length <= 7 ? { weekday: "short" } : { day: "numeric", month: "numeric" }).format(dayDate(day.key)) : ""}</span>)}
        </div>
      </div>
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Show these values as a table</summary>
        <table className="w-full text-left text-sm">
          <thead><tr><th scope="col" className="py-1">{unit === "week" ? "Week" : "Day"}</th><th scope="col">Focus time</th><th scope="col">Sessions</th></tr></thead>
          <tbody>{totals.map((day) => <tr key={day.key} className="border-t border-[var(--color-border-subtle)]"><td className="py-1 pr-2">{label(day.key)}</td><td>{formatMinutes(day.minutes)}</td><td>{day.sessions}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

function Exports({ state, onMessage }: { state: PomodoroState; onMessage: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  // Built when asked for, never while the timer runs.
  function build() {
    const { settings, session, history, tasks } = state;
    const permission = notificationState();
    const task = tasks.find(({ id }) => id === settings.activeTaskId)?.title ?? "";
    const { config, targetSessions } = settings;
    const checks = buildPomodoroChecks({ config, task, targetSessions, notificationSupported: permission !== "unsupported", notificationPermission: permission });
    return buildPomodoroReport({ task, targetSessions, phase: session.phase, status: session.status, remainingSeconds: Math.ceil(remainingMsAt(session, Date.now()) / 1000), config, history, checks });
  }
  const json = () => `${JSON.stringify(build(), null, 2)}\n`;
  async function zip() {
    setBusy(true);
    try {
      const { default: JSZip } = await import("jszip");
      const pack = new JSZip();
      pack.file("pomodoro-summary.md", buildPomodoroMarkdown(build()));
      pack.file("pomodoro-report.json", json());
      pack.file("pomodoro-history.csv", historyToCsv(state.history));
      pack.file("drift-resistant-timer.js", buildJavaScriptTimerStarter(state.settings.config));
      pack.file("README.md", "# Darma Pomodoro files\n\n- `pomodoro-summary.md`: today's summary and setup checks\n- `pomodoro-report.json`: settings, timer state, history and today's totals\n- `pomodoro-history.csv`: finished and skipped sessions\n- `drift-resistant-timer.js`: a starter timer for developers\n\nThese files were made in your browser.\n");
      const url = URL.createObjectURL(await pack.generateAsync({ type: "blob" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "pomodoro-focus-pack.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      onMessage("The ZIP file could not be made. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="mt-4 border-t border-[var(--color-border-default)] pt-2">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">More export formats</summary>
      <p className="text-sm text-[var(--color-text-secondary)]">These include your whole history, not only the sessions shown above.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => downloadText("pomodoro-summary.md", buildPomodoroMarkdown(build()), "text/markdown;charset=utf-8")}>Summary (Markdown)</Button>
        <Button variant="secondary" onClick={() => downloadText("pomodoro-report.json", json(), "application/json")}>Report (JSON)</Button>
        <Button variant="secondary" onClick={() => downloadText("drift-resistant-timer.js", buildJavaScriptTimerStarter(state.settings.config), "text/javascript;charset=utf-8")}>Timer code (JavaScript)</Button>
        <Button variant="secondary" loading={busy} onClick={zip}>Everything (ZIP)</Button>
      </div>
    </details>
  );
}

export function HistoryPanel({ state, onConfirm, onMessage }: { state: PomodoroState; onConfirm: (request: ConfirmRequest) => void; onMessage: (message: string) => void }) {
  const { history } = state;
  const [filter, setFilter] = useState<HistoryFilter>(DEFAULT_FILTER);
  const [shown, setShown] = useState(PAGE);
  // Rebuilt when the history or the filter changes, not on every tick.
  const view = useMemo(() => {
    if (!history.length) return null;
    const now = new Date();
    const range = resolveRange(filter, now);
    const entries = filterHistory(history, filter, now);
    return { range, entries, summary: summarize(entries), chart: range ? focusByDay(entries, range) : null };
  }, [filter, history]);
  const change = (patch: Partial<HistoryFilter>) => { setFilter((current) => ({ ...current, ...patch })); setShown(PAGE); };

  return (
    <section aria-labelledby="pomo-history-title" className="rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4 sm:p-5">
      <h2 id="pomo-history-title" tabIndex={-1} className="text-lg font-bold focus:outline-none">History</h2>
      {!view ? <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">Your finished sessions will appear here, with totals by day. They stay in this browser.</p> : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <label className="text-sm font-semibold">Period
              <Select className="mt-1" value={filter.range} onChange={(event) => change({ range: event.target.value as RangeId })}>
                <option value="today">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="custom">Choose dates</option>
              </Select>
            </label>
            <label className="text-sm font-semibold">Type
              <Select className="mt-1" value={filter.phase} onChange={(event) => change({ phase: event.target.value as HistoryFilter["phase"] })}>
                <option value="all">All types</option>{Object.entries(PHASE_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </Select>
            </label>
            <label className="text-sm font-semibold">Result
              <Select className="mt-1" value={filter.status} onChange={(event) => change({ status: event.target.value as HistoryFilter["status"] })}>
                <option value="all">All results</option><option value="completed">Finished</option><option value="skipped">Skipped</option>
              </Select>
            </label>
            <label className="text-sm font-semibold">Task name
              <Input className="mt-1" value={filter.task} onChange={(event) => change({ task: event.target.value })} />
            </label>
            {filter.range === "custom" ? (
              <>
                <label className="text-sm font-semibold">From<Input className="mt-1" type="date" value={filter.from} onChange={(event) => change({ from: event.target.value })} /></label>
                <label className="text-sm font-semibold">To<Input className="mt-1" type="date" value={filter.to} onChange={(event) => change({ to: event.target.value })} /></label>
              </>
            ) : null}
          </div>

          {!view.range ? <p role="status" className="mt-4 text-sm">{filter.from && filter.to ? "The first date must be before the last date." : "Choose a first and a last date."}</p> : (
            <>
              <p role="status" className="mt-4 text-base" data-testid="pomo-history-summary">
                <strong>{formatMinutes(view.summary.minutes)}</strong> of focus in <strong>{view.summary.sessions}</strong> finished session{view.summary.sessions === 1 ? "" : "s"}{filter.range === "today" ? "" : `, on ${view.summary.days} day${view.summary.days === 1 ? "" : "s"}`}.{view.summary.skipped ? ` ${view.summary.skipped} skipped.` : ""}
              </p>
              {view.chart && view.chart.totals.length > 1 && view.summary.sessions ? <FocusChart totals={view.chart.totals} unit={view.chart.unit} /> : null}
              {view.entries.length ? (
                <ul className="mt-4 divide-y divide-[var(--color-border-default)] border-y border-[var(--color-border-default)]" aria-label="Sessions">
                  {view.entries.slice(0, shown).map((entry) => (
                    <li key={entry.id} className="flex items-center gap-3 py-1 text-sm">
                      <div className="min-w-0 flex-1 py-1">
                        <p className="break-words font-semibold">{entry.task || PHASE_LABEL[entry.phase]}</p>
                        <p className="text-[var(--color-text-secondary)]">{longDay(entryDay(entry))}, {time(entry.startedAt)} to {time(entry.endedAt)}. {entry.task ? `${PHASE_LABEL[entry.phase]}, ` : ""}{formatMinutes(entry.elapsedSeconds / 60)}{entry.status === "skipped" ? ", skipped" : ""}</p>
                      </div>
                      <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={`Delete ${entry.task || PHASE_LABEL[entry.phase]}, ${longDay(entryDay(entry))}, ${time(entry.startedAt)}`} onClick={() => onConfirm({ title: "Delete this session?", body: <p>It will be taken out of your history and totals. This cannot be undone.</p>, confirm: "Delete session", danger: true, run: () => { getPomodoroStore().deleteEntries([entry.id]); onMessage("Session deleted."); moveFocus("#pomo-history-title"); } })}><Trash2 className="h-4 w-4" aria-hidden /></Button>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-4 text-sm text-[var(--color-text-secondary)]">No sessions match. Try a longer period or fewer filters.</p>}
              {view.entries.length > shown ? <Button variant="ghost" className="mt-2" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, view.entries.length - shown)} more of {view.entries.length}</Button> : null}
            </>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!view.entries.length} leftIcon={<Download className="h-4 w-4" aria-hidden />} onClick={() => downloadText("pomodoro-history.csv", historyToCsv(view.entries), "text/csv;charset=utf-8")}>Download these as a spreadsheet (CSV)</Button>
            <Button variant="ghost" leftIcon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={() => onConfirm({
              title: "Clear all history?",
              body: <p>All {history.length.toLocaleString("en")} saved sessions will be deleted, not only the ones shown. Your tasks, presets and running timer stay. This cannot be undone.</p>,
              confirm: "Clear history",
              cancel: "Keep history",
              danger: true,
              extra: { label: "Download backup", run: () => downloadText("darma-pomodoro-backup.json", getPomodoroStore().backup(), "application/json") },
              run: () => { getPomodoroStore().clearHistory(); onMessage("History cleared."); moveFocus("#pomo-history-title"); },
            })}>Clear history</Button>
          </div>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">This browser keeps your latest {MAX_HISTORY.toLocaleString("en")} sessions. A session counts on the day it ended.</p>
        </>
      )}
      <Exports state={state} onMessage={onMessage} />
    </section>
  );
}
