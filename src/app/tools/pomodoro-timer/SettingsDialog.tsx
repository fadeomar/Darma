"use client";

import { useRef, useState } from "react";
import { Bell, Download, Play, Trash2, Upload } from "lucide-react";
import { Button, Select } from "@/components/ui";
import { downloadText } from "../_shared/clientUtils";
import { askForNotifications, notificationState, playSound, SOUND_LABEL, unlockSound } from "./alerts";
import { Check, moveFocus, NumberField, Sheet, type ConfirmRequest } from "./dialogs";
import { MAX_IMPORT_BYTES, parseBackup, SOUNDS, THEMES, type PomodoroData } from "./storage";
import type { PomodoroState } from "./store";
import type { AlertSound, PomodoroTheme } from "./types";
import { getPomodoroStore } from "./usePomodoro";

const THEME_LABEL: Record<PomodoroTheme, string> = { classic: "Darma classic", forest: "Forest calm", ocean: "Ocean mist", sunrise: "Sunrise", night: "Night desk" };
const plural = (count: number, word: string) => `${count.toLocaleString("en")} ${word}${count === 1 ? "" : "s"}`;
const heading = "text-base font-bold";

export function SettingsDialog({ state, announcement, onClose, onConfirm }: { state: PomodoroState; announcement: string; onClose: () => void; onConfirm: (request: ConfirmRequest) => void }) {
  const store = getPomodoroStore();
  const { settings, session } = state;
  const { config } = settings;
  const [permission, setPermission] = useState(notificationState);
  const file = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState<{ data: Partial<PomodoroData>; rejected: number } | null>(null);
  const [problem, setProblem] = useState("");
  // Shown in this window: the page behind it cannot be seen or heard while it is open.
  const [note, setNote] = useState("");
  const active = session.status !== "idle";

  async function readFile(chosen: File | undefined) {
    setImporting(null);
    setProblem("");
    setNote("");
    if (!chosen) return;
    if (chosen.size > MAX_IMPORT_BYTES) {
      setProblem("That file is larger than 5 MB, so it is not a Pomodoro backup.");
      return;
    }
    const result = parseBackup(await chosen.text().catch(() => ""));
    if (result.ok === false) setProblem(result.error);
    else setImporting({ data: result.data, rejected: result.rejected });
  }

  function runImport(mode: "merge" | "replace") {
    if (!importing) return;
    const done = store.importData(importing.data, mode);
    setImporting(null);
    moveFocus("#pomo-restore");
    if (done) setNote(mode === "merge" ? "Backup added to what you had." : "Backup restored.");
    else setProblem("There was not enough space to save that backup. Nothing was changed.");
  }

  return (
    <Sheet title="Settings" onClose={onClose} wide>
      <p className="text-sm text-[var(--color-text-secondary)]">Changes are saved as you make them.{active ? " The session you have started keeps its length. New lengths apply from the next one." : ""}</p>

      <section className="mt-4">
        <h3 className={heading}>Minutes</h3>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumberField label="Focus" value={config.focusMinutes} min={1} max={180} onCommit={(focusMinutes) => store.updateConfig({ focusMinutes })} />
          <NumberField label="Short break" value={config.shortBreakMinutes} min={1} max={60} onCommit={(shortBreakMinutes) => store.updateConfig({ shortBreakMinutes })} />
          <NumberField label="Long break" value={config.longBreakMinutes} min={1} max={120} onCommit={(longBreakMinutes) => store.updateConfig({ longBreakMinutes })} />
          <NumberField label="Sessions per cycle" value={config.sessionsBeforeLongBreak} min={1} max={12} onCommit={(sessionsBeforeLongBreak) => store.updateConfig({ sessionsBeforeLongBreak })} />
        </div>
        <p id="pomo-sessions-per-cycle-note" tabIndex={-1} className="mt-2 text-sm text-[var(--color-text-secondary)] focus:outline-none">A long break follows the last focus session in each cycle.</p>
        {session.cycleDone > 0 ? <Button size="sm" variant="ghost" className="mt-1 min-h-11" onClick={() => { store.restartCycle(); setNote("The cycle starts again from session 1."); moveFocus("#pomo-sessions-per-cycle-note"); }}>Start the cycle again from session 1</Button> : null}
      </section>

      <section className="mt-5 border-t border-[var(--color-border-default)] pt-4">
        <h3 className={heading}>When a session ends</h3>
        <Check label="Play a sound" checked={config.soundEnabled} onChange={(soundEnabled) => store.updateConfig({ soundEnabled })} />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <label className="text-sm font-semibold">Sound
            <Select className="mt-1" value={settings.sound} onChange={(event) => store.updateSettings({ sound: event.target.value as AlertSound })}>
              {SOUNDS.map((sound) => <option key={sound} value={sound}>{SOUND_LABEL[sound]}</option>)}
            </Select>
          </label>
          <label className="text-sm font-semibold">Volume: {Math.round(config.volume * 100)}%
            <input type="range" min={0} max={1} step={0.05} value={config.volume} onChange={(event) => store.updateConfig({ volume: Number(event.target.value) })} className="mt-1 block h-11 w-full accent-[var(--color-primary)]" />
          </label>
          <Button variant="secondary" leftIcon={<Play className="h-4 w-4" aria-hidden />} onClick={() => { unlockSound(); playSound(settings.sound, config.volume); }}>Hear it</Button>
        </div>
        {permission === "granted" ? (
          <Check label="Show a notification" hint="Your device can still hold notifications back, for example in a do not disturb mode." checked={config.notificationsEnabled} onChange={(notificationsEnabled) => store.updateConfig({ notificationsEnabled })} />
        ) : permission === "default" ? (
          <div className="mt-3">
            <Button variant="secondary" leftIcon={<Bell className="h-4 w-4" aria-hidden />} onClick={async () => {
              const answer = await askForNotifications();
              setPermission(answer);
              if (answer === "granted") store.updateConfig({ notificationsEnabled: true });
            }}>Turn on notifications</Button>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">Your browser will ask you to allow them.</p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-[var(--color-text-secondary)]">{permission === "denied" ? "Notifications are blocked for this site. You can allow them in your browser's site settings." : "This browser does not offer notifications here."} The page and its tab title still show when a session ends.</p>
        )}
        <Check label="Start breaks automatically" checked={config.autoStartBreaks} onChange={(autoStartBreaks) => store.updateConfig({ autoStartBreaks })} />
        <Check label="Start focus sessions automatically" checked={config.autoStartFocus} onChange={(autoStartFocus) => store.updateConfig({ autoStartFocus })} />
      </section>

      <section className="mt-5 border-t border-[var(--color-border-default)] pt-4">
        <h3 className={heading}>Look and controls</h3>
        <fieldset className="mt-2">
          <legend className="text-sm font-semibold">Timer theme</legend>
          <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {THEMES.map((theme) => (
              <label key={theme} className="flex min-h-11 cursor-pointer flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] p-2 text-sm font-semibold has-[:checked]:border-[var(--color-primary)] has-[:checked]:ring-2 has-[:checked]:ring-[var(--color-primary)]">
                <span className="pomo pomo-theme-swatch flex h-10 items-center justify-center gap-1 rounded-[var(--radius-sm)]" data-pomo-theme={theme} aria-hidden>
                  {["focus", "short", "long"].map((name) => <span key={name} className="h-3 w-3 rounded-full" style={{ background: `var(--pomo-${name})` }} />)}
                </span>
                <span className="flex items-center gap-2"><input type="radio" name="pomo-theme" className="h-4 w-4 accent-[var(--color-primary)]" checked={settings.theme === theme} onChange={() => store.updateSettings({ theme })} />{THEME_LABEL[theme]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Check label="Show seconds" hint="Turn this off for a calmer countdown in minutes." checked={settings.showSeconds} onChange={(showSeconds) => store.updateSettings({ showSeconds })} />
        <Check label="Keep the screen on in Focus view" hint="Works while a session is running, in browsers that allow it." checked={settings.keepAwake} onChange={(keepAwake) => store.updateSettings({ keepAwake })} />
        <Check label="Keyboard shortcuts" hint="Space starts or pauses, R resets, S skips, F opens Focus view." checked={settings.shortcuts} onChange={(shortcuts) => store.updateSettings({ shortcuts })} />
      </section>

      <section className="mt-5 border-t border-[var(--color-border-default)] pt-4">
        <h3 className={heading}>Your data</h3>
        <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">Everything is kept in this browser and never uploaded. A backup file lets you move it to another browser.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" leftIcon={<Download className="h-4 w-4" aria-hidden />} onClick={() => downloadText("darma-pomodoro-backup.json", store.backup(), "application/json")}>Download backup</Button>
          <Button id="pomo-restore" variant="secondary" leftIcon={<Upload className="h-4 w-4" aria-hidden />} onClick={() => file.current?.click()}>Restore a backup</Button>
          <input ref={file} type="file" accept=".json,application/json" className="hidden" aria-label="Backup file" onChange={(event) => { void readFile(event.target.files?.[0]); event.target.value = ""; }} />
          <Button variant="danger" leftIcon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={() => onConfirm({
            title: "Delete everything?",
            body: <p>This removes your history, tasks, presets and settings from this browser{active ? ", and ends the session you have started" : ""}. It cannot be undone.</p>,
            confirm: "Delete everything",
            cancel: "Keep my data",
            danger: true,
            extra: { label: "Download backup", run: () => downloadText("darma-pomodoro-backup.json", store.backup(), "application/json") },
            run: () => { store.eraseAll(); setNote("Everything was deleted."); },
          })}>Delete everything</Button>
        </div>
        <div role="status" data-testid="pomo-settings-status">
          <span className="sr-only">{announcement}</span>
          {note ? <p className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]">{note}</p> : null}
          {problem ? <p className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-text)]">{problem}</p> : null}
          {importing ? (
            <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] p-3 text-sm leading-6">
              <p className="font-semibold">This backup has {plural(importing.data.history?.length ?? 0, "session")}, {plural(importing.data.tasks?.length ?? 0, "task")} and {plural(importing.data.presets?.length ?? 0, "preset")}.</p>
              {importing.rejected ? <p>{plural(importing.rejected, "item")} could not be read and will be left out.</p> : null}
              <p>Your running timer is not affected either way.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button onClick={() => runImport("merge")}>Add to what I have</Button>
                <Button variant="danger" onClick={() => runImport("replace")}>Replace what I have</Button>
                <Button variant="ghost" onClick={() => { setImporting(null); moveFocus("#pomo-restore"); }}>Cancel</Button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </Sheet>
  );
}
