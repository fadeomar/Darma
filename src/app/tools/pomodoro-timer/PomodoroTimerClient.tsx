"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Maximize2, Minus, Plus, Settings2, X } from "lucide-react";
import { Button } from "@/components/ui";
import { FavoriteToolButton } from "@/features/tools/components/FavoriteToolButton";
import { useFavoriteTools } from "@/features/tools/hooks/useFavoriteTools";
import { downloadText } from "../_shared/clientUtils";
import { unlockSound } from "./alerts";
import { ConfirmDialog, moveFocus, type ConfirmRequest } from "./dialogs";
import { FocusView } from "./FocusView";
import { HistoryPanel } from "./HistoryPanel";
import { POMODORO_PRESETS } from "./presets";
import { PresetsPanel } from "./PresetsPanel";
import { formatMinutes, parseCycleHash } from "./reports";
import { SettingsDialog } from "./SettingsDialog";
import { TasksPanel } from "./TasksPanel";
import { TimerCard, type TimerActions } from "./TimerCard";
import { PHASE_LABEL, summarizeHistory } from "./timer";
import type { PomodoroDurations, TimerPhase } from "./types";
import { getPomodoroStore, usePomodoroEngine, usePomodoroState, useTimerTitle } from "./usePomodoro";
import "./pomodoro.css";

/** Controls that use letters themselves. */
const TYPING = "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='combobox'], [role='listbox'], [role='menu']";
/** Controls that the space bar already works. */
const PRESSABLE = "button, a, summary, video, audio, [role='button'], [role='tab']";

const box = "rounded-[var(--radius-md)] border p-3 text-sm leading-6";
const infoBox = `${box} border-[var(--color-info-border)] bg-[var(--color-info-bg)] text-[var(--color-text-primary)]`;

export default function PomodoroTimerClient() {
  const state = usePomodoroState();
  const { session, settings, history } = state;
  const [message, setMessage] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusView, setFocusView] = useState(false);
  const [sharedCycle, setSharedCycle] = useState<PomodoroDurations | null>(null);
  const { isFavorite } = useFavoriteTools();

  usePomodoroEngine(useCallback((text: string) => setAnnouncement(text), []));
  useTimerTitle(session, settings.showSeconds);

  // Messages fade from the page once they have been up for a while.
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 10_000);
    return () => window.clearTimeout(timer);
  }, [message]);

  // A question about a session that has since ended no longer applies.
  const question = confirming && confirming.sessionId !== undefined && confirming.sessionId !== session.sessionId ? null : confirming;

  // "Today" has to change at midnight even if nothing else does.
  const [day, setDay] = useState("");
  useEffect(() => {
    const update = () => setDay(new Date().toDateString());
    update();
    const timer = window.setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [history]);
  const today = useMemo(() => summarizeHistory(history, day ? new Date(day) : new Date()), [history, day]);

  useEffect(() => {
    const read = () => setSharedCycle(parseCycleHash(window.location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  function closeShared() {
    setSharedCycle(null);
    moveFocus("[data-pomo-start]");
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  }

  const actions: TimerActions = useMemo(() => {
    const store = () => getPomodoroStore();
    const left = "It will not be added to your history.";
    return {
      toggle() {
        unlockSound();
        if (store().getState().session.status === "running") store().pause();
        else store().start();
      },
      reset() {
        const { sessionId, phase, status } = store().getState().session;
        if (status === "idle") return;
        setConfirming({
          title: `Start this ${phase === "focus" ? "focus session" : "break"} again?`,
          body: <p>The time you have done so far will be cleared. {left}</p>,
          confirm: "Reset the timer",
          cancel: "Keep going",
          sessionId,
          run: () => { store().reset(sessionId); },
        });
      },
      skip() {
        const { sessionId, phase, status } = store().getState().session;
        // Ending a break early loses nothing, so it does not need a question.
        if (status === "idle" || phase !== "focus") {
          store().skip(sessionId);
          return;
        }
        setConfirming({
          title: "Skip the rest of this focus session?",
          body: <p>It will be saved as skipped. It will not count towards your goal, and your break comes next.</p>,
          confirm: "Skip to the break",
          cancel: "Keep going",
          sessionId,
          run: () => { store().skip(sessionId); },
        });
      },
      selectPhase(next: TimerPhase) {
        const { sessionId, phase, status } = store().getState().session;
        if (next === phase) return;
        if (status === "idle") {
          store().selectPhase(next, sessionId);
          return;
        }
        setConfirming({
          title: `Stop and switch to ${PHASE_LABEL[next].toLowerCase()}?`,
          body: <p>Your {phase === "focus" ? "focus session" : "break"} is still going. If you switch, it ends now. {left}</p>,
          confirm: `Switch to ${PHASE_LABEL[next].toLowerCase()}`,
          cancel: "Keep going",
          sessionId,
          run: () => { store().selectPhase(next, sessionId); },
        });
      },
      addTask() {
        const field = document.getElementById("pomo-new-task");
        field?.focus();
      },
      undoLast() {
        const { last } = store().getState().session;
        if (last) store().deleteEntries([last.sessionId]);
        store().clearLast();
        moveFocus("dialog[open] [data-pomo-start], [data-pomo-start]");
        setMessage("That session was taken out of your history.");
      },
    };
  }, []);

  useEffect(() => {
    if (!settings.shortcuts) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : document.body;
      // Only when nothing else has focus, or something in this tool does.
      if (target !== document.body && !target.closest("[data-tool-flow]")) return;
      if (target.closest(TYPING) || (event.code === "Space" && target.closest(PRESSABLE))) return;
      // Stay out of the way of any open window except Focus view.
      const open = [...document.querySelectorAll("dialog[open], [role='dialog'], [aria-modal='true']")];
      if (open.some((element) => !element.hasAttribute("data-pomo-focus-view"))) return;
      const key = event.key.toLowerCase();
      const run = event.code === "Space" ? actions.toggle : key === "r" ? actions.reset : key === "s" ? actions.skip : key === "f" ? () => setFocusView((value) => !value) : null;
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [actions, settings.shortcuts]);

  const goal = settings.targetSessions;
  const reached = today.completedFocusSessions >= goal;
  const setGoal = (targetSessions: number) => getPomodoroStore().updateSettings({ targetSessions });
  const offerFavorite = !settings.favoriteHintDismissed && !isFavorite("pomodoro-timer") && today.completedFocusSessions > 0 && session.status !== "running";

  return (
    <div data-tool-flow="stacked" className="pomo-scope space-y-4 text-[var(--color-text-primary)]">
      <p className="sr-only" role="status" data-testid="pomo-announcer">{announcement}</p>

      {sharedCycle ? (
        <div className={`${infoBox} flex flex-wrap items-center gap-3`}>
          <p className="min-w-0 flex-1 basis-60">This link has a cycle in it: {sharedCycle.focusMinutes} min focus, {sharedCycle.shortBreakMinutes} min break, and a {sharedCycle.longBreakMinutes} min break after {sharedCycle.sessionsBeforeLongBreak} session{sharedCycle.sessionsBeforeLongBreak === 1 ? "" : "s"}.</p>
          <Button onClick={() => {
            const match = POMODORO_PRESETS.find(({ config }) => (Object.keys(sharedCycle) as (keyof PomodoroDurations)[]).every((key) => config[key] === sharedCycle[key]));
            getPomodoroStore().applyDurations(sharedCycle, match?.id ?? null);
            closeShared();
          }}>Use this cycle</Button>
          <Button variant="ghost" onClick={closeShared}>No thanks</Button>
        </div>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-label="Timer" className="pomo min-w-0 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] p-3 shadow-[var(--shadow-card)] sm:p-4" data-pomo-theme={settings.theme} data-pomo-phase={session.phase}>
          <TimerCard state={state} actions={actions} toolbar={(
            <>
              <button type="button" className="pomo-button" onClick={() => setSettingsOpen(true)}><Settings2 className="h-4 w-4" aria-hidden />Settings</button>
              <button type="button" className="pomo-button" onClick={() => setFocusView(true)}><Maximize2 className="h-4 w-4" aria-hidden />Focus view</button>
            </>
          )} />
        </section>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <section aria-labelledby="pomo-today-title" className="rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4 sm:p-5">
            <h2 id="pomo-today-title" className="text-lg font-bold">Today</h2>
            <p className="mt-1 text-2xl font-bold" data-testid="pomo-today">{formatMinutes(today.focusSeconds / 60)} <span className="text-base font-normal text-[var(--color-text-secondary)]">of focus</span></p>
            <div role="progressbar" aria-label="Daily goal" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal, today.completedFocusSessions)} aria-valuetext={`${today.completedFocusSessions} of ${goal} sessions`} className="mt-3 h-3 overflow-hidden rounded-full border border-[var(--color-text-tertiary)]">
              <div className="pomo-bar h-full" style={{ width: `${Math.min(100, (today.completedFocusSessions / goal) * 100)}%` }} />
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-sm">
              <p data-testid="pomo-goal">{today.completedFocusSessions} of {goal} session{goal === 1 ? "" : "s"}{reached ? ". Goal reached." : ""}</p>
              <div className="flex" role="group" aria-label="Change daily goal">
                <Button size="icon" variant="ghost" className="h-11 w-11" aria-label="Lower goal" disabled={goal <= 1} onClick={() => setGoal(goal - 1)}><Minus className="h-4 w-4" aria-hidden /></Button>
                <Button size="icon" variant="ghost" className="h-11 w-11" aria-label="Raise goal" disabled={goal >= 24} onClick={() => setGoal(goal + 1)}><Plus className="h-4 w-4" aria-hidden /></Button>
              </div>
            </div>
          </section>
          <TasksPanel state={state} onConfirm={setConfirming} onMessage={setMessage} />
        </div>
      </div>

      {!state.saved ? <p role="status" className={`${box} border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]`}>This browser is not letting the page save. The timer works, but it will be lost if you close or reload this page.</p> : null}
      {state.damaged ? (
        <div role="status" className={`${infoBox} flex flex-wrap items-center gap-3`}>
          <p className="min-w-0 flex-1 basis-60">Some of your saved data could not be read. Everything that could be read is here, and the original was kept for you to download.</p>
          <Button variant="secondary" onClick={() => downloadText("darma-pomodoro-original-data.json", getPomodoroStore().recoveryCopy() ?? "{}", "application/json")}>Download original</Button>
          <Button variant="ghost" onClick={() => { getPomodoroStore().dismissDamaged(); moveFocus("[data-pomo-start]"); }}>Dismiss</Button>
        </div>
      ) : null}
      {offerFavorite ? (
        <div className={`${infoBox} flex flex-wrap items-center gap-3`}>
          <p className="min-w-0 flex-1 basis-60">Want to find this timer quickly next time? Add it to your Darma favorites. You do not need an account.</p>
          <FavoriteToolButton toolId="pomodoro-timer" toolTitle="Pomodoro Timer" size="md" />
          <Button variant="ghost" onClick={() => { getPomodoroStore().updateSettings({ favoriteHintDismissed: true }); moveFocus("[data-pomo-start]"); }}>No thanks</Button>
        </div>
      ) : null}

      <PresetsPanel state={state} onConfirm={setConfirming} onMessage={setMessage} />
      <HistoryPanel state={state} onConfirm={setConfirming} onMessage={setMessage} />

      {focusView ? <FocusView state={state} announcement={announcement} actions={actions} onClose={() => setFocusView(false)} /> : null}
      {settingsOpen ? <SettingsDialog state={state} announcement={announcement} onClose={() => setSettingsOpen(false)} onConfirm={setConfirming} /> : null}
      {question ? <ConfirmDialog request={question} onClose={() => setConfirming(null)} /> : null}

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4" data-testid="pomo-message">
        {message ? (
          <div className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-raised)] py-1 pl-4 pr-1 text-sm font-semibold shadow-lg">
            <span className="min-w-0 break-words">{message}</span>
            <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label="Dismiss message" onClick={() => setMessage("")}><X className="h-4 w-4" aria-hidden /></Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
