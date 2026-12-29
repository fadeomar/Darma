"use client";

import { useState } from "react";
import { Check as CheckIcon, Copy, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { moveFocus, NumberField, Sheet, type ConfirmRequest } from "./dialogs";
import { POMODORO_PRESETS, QUICK_PRESET_IDS } from "./presets";
import { cycleLink } from "./reports";
import { findPreset, type PomodoroState } from "./store";
import type { PomodoroPreset } from "./types";
import { getPomodoroStore } from "./usePomodoro";

type Draft = Omit<PomodoroPreset, "id"> & { id?: string };
const quick = QUICK_PRESET_IDS.map((id) => POMODORO_PRESETS.find((preset) => preset.id === id)!);
const others = POMODORO_PRESETS.filter((preset) => !quick.includes(preset));

function PresetEditor({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const [value, setValue] = useState(draft);
  const [missing, setMissing] = useState(false);
  const config = (patch: Partial<PomodoroPreset["config"]>) => setValue((current) => ({ ...current, config: { ...current.config, ...patch } }));
  return (
    <Sheet title={draft.id ? "Edit preset" : "Save a preset"} onClose={onClose} initialFocus="#pomo-preset-name">
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (!value.name.trim()) {
          setMissing(true);
          document.getElementById("pomo-preset-name")?.focus();
          return;
        }
        getPomodoroStore().savePreset(value);
        onClose();
      }}>
        <div>
          <label htmlFor="pomo-preset-name" className="mb-1 block text-sm font-semibold">Name</label>
          <Input id="pomo-preset-name" maxLength={60} value={value.name} aria-invalid={missing || undefined} aria-describedby={missing ? "pomo-preset-error" : undefined} onChange={(event) => { setMissing(false); setValue({ ...value, name: event.target.value }); }} />
          {missing ? <p id="pomo-preset-error" className="mt-1 text-sm font-semibold text-[var(--color-danger-text)]">Give the preset a name.</p> : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Focus minutes" value={value.config.focusMinutes} min={1} max={180} onCommit={(focusMinutes) => config({ focusMinutes })} />
          <NumberField label="Short break minutes" value={value.config.shortBreakMinutes} min={1} max={60} onCommit={(shortBreakMinutes) => config({ shortBreakMinutes })} />
          <NumberField label="Long break minutes" value={value.config.longBreakMinutes} min={1} max={120} onCommit={(longBreakMinutes) => config({ longBreakMinutes })} />
          <NumberField label="Sessions per cycle" value={value.config.sessionsBeforeLongBreak} min={1} max={12} onCommit={(sessionsBeforeLongBreak) => config({ sessionsBeforeLongBreak })} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save preset</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function PresetsPanel({ state, onConfirm, onMessage }: { state: PomodoroState; onConfirm: (request: ConfirmRequest) => void; onMessage: (message: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const { settings, presets, session } = state;
  const chosen = findPreset(settings.presetId, presets);
  const chosenIsBuiltIn = chosen && !chosen.id.startsWith("custom-");
  const extrasApplied = chosen && settings.targetSessions === chosen.targetSessions && settings.config.autoStartBreaks === chosen.config.autoStartBreaks && settings.config.autoStartFocus === chosen.config.autoStartFocus && state.tasks.some((task) => task.title === chosen.task);

  function apply(preset: PomodoroPreset) {
    getPomodoroStore().applyDurations(preset.config, preset.id);
    onMessage(session.status === "idle" ? `${preset.name} is set.` : `${preset.name} is set. Your current session keeps going, and the new lengths start with the next one.`);
  }

  async function share() {
    const link = cycleLink(window.location.origin, settings.config);
    try {
      await navigator.clipboard.writeText(link);
      onMessage("Link copied. It holds only the session lengths.");
    } catch {
      onMessage(`Copying is blocked. The link is ${link}`);
    }
  }

  const card = (preset: PomodoroPreset) => {
    const { focusMinutes, shortBreakMinutes } = preset.config;
    const selected = preset.id === settings.presetId;
    return (
      <button key={preset.id} type="button" aria-pressed={selected} onClick={() => apply(preset)} className={`flex min-h-16 w-full min-w-0 flex-col items-start rounded-[var(--radius-md)] border p-3 text-left ${selected ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]" : "border-[var(--color-border-default)] bg-[var(--color-surface-base)] hover:border-[var(--color-border-strong)]"}`}>
        <span className="flex w-full items-start justify-between gap-2 text-sm font-bold"><span className="min-w-0 break-words">{preset.name}</span>{selected ? <CheckIcon className="h-4 w-4 shrink-0" aria-hidden /> : null}</span>
        <span className="mt-1 text-sm text-[var(--color-text-secondary)]">{/\d/.test(preset.name) ? preset.description : `${focusMinutes} min focus, ${shortBreakMinutes} min break`}</span>
      </button>
    );
  };

  return (
    <section aria-labelledby="pomo-presets-title" className="rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="pomo-presets-title" tabIndex={-1} className="text-lg font-bold focus:outline-none">Presets</h2>
        <div className="flex flex-wrap gap-1">
          <Button variant="ghost" leftIcon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setDraft({ name: "", description: "", task: "", targetSessions: settings.targetSessions, config: settings.config })}>Save my own</Button>
          <Button variant="ghost" leftIcon={<Share2 className="h-4 w-4" aria-hidden />} onClick={share}>Copy link to this cycle</Button>
        </div>
      </div>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">Presets change the session lengths only. Your task and daily goal stay as they are.</p>

      {presets.length ? (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Your presets">
          {presets.map((preset) => (
            <li key={preset.id} className="min-w-0">
              {card(preset)}
              <div className="flex">
                <Button size="icon" variant="ghost" className="h-11 w-11" aria-label={`Edit ${preset.name}`} onClick={() => setDraft(preset)}><Pencil className="h-4 w-4" aria-hidden /></Button>
                <Button size="icon" variant="ghost" className="h-11 w-11" aria-label={`Duplicate ${preset.name}`} onClick={() => setDraft({ ...preset, id: undefined, name: `${preset.name} copy`.slice(0, 60) })}><Copy className="h-4 w-4" aria-hidden /></Button>
                <Button size="icon" variant="ghost" className="h-11 w-11" aria-label={`Delete ${preset.name}`} onClick={() => onConfirm({ title: `Delete "${preset.name}"?`, body: <p>Your timer keeps its current lengths.</p>, confirm: "Delete preset", danger: true, run: () => { getPomodoroStore().deletePreset(preset.id); moveFocus("#pomo-presets-title"); } })}><Trash2 className="h-4 w-4" aria-hidden /></Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{quick.map(card)}</div>
      {showAll ? <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{others.map(card)}</div> : null}
      <Button variant="ghost" className="mt-2" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer presets" : `Show all ${POMODORO_PRESETS.length} presets`}</Button>

      {chosen && chosenIsBuiltIn && !extrasApplied ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-md)] bg-[var(--color-surface-subtle)] p-3 text-sm">
          <p className="min-w-0 flex-1 basis-64">{chosen.name} also suggests a goal of {chosen.targetSessions} sessions, the task &ldquo;{chosen.task}&rdquo; and its own automatic start settings.</p>
          <Button variant="secondary" onClick={() => { getPomodoroStore().applyTemplateExtras(chosen); onMessage(`All of ${chosen.name} is set.`); moveFocus("#pomo-presets-title"); }}>Use those too</Button>
        </div>
      ) : null}
      {draft ? <PresetEditor draft={draft} onClose={() => setDraft(null)} /> : null}
    </section>
  );
}
