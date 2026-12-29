"use client";

import type { ReactNode } from "react";
import { Coffee, Focus, Pause, Play, Plus, RotateCcw, SkipForward, Sofa, Volume2, VolumeX } from "lucide-react";
import { formatMinutes } from "./reports";
import type { PomodoroState } from "./store";
import { nextPomodoroPhase, PHASE_LABEL, phaseSeconds } from "./timer";
import type { TimerPhase, TimerSession } from "./types";
import { displayTime, getPomodoroStore, useSecondsLeft } from "./usePomodoro";

export type TimerActions = {
  toggle: () => void;
  reset: () => void;
  skip: () => void;
  selectPhase: (phase: TimerPhase) => void;
  addTask: () => void;
  undoLast: () => void;
};

const PHASES: { id: TimerPhase; icon: typeof Focus }[] = [
  { id: "focus", icon: Focus },
  { id: "shortBreak", icon: Coffee },
  { id: "longBreak", icon: Sofa },
];
const RADIUS = 54;
const LENGTH = 2 * Math.PI * RADIUS;

const clock = (time: number) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(time);

function Face({ session, showSeconds, large }: { session: TimerSession; showSeconds: boolean; large: boolean }) {
  const seconds = useSecondsLeft(session);
  const left = Math.min(1, seconds / (session.durationMs / 1000));
  const text = displayTime(seconds, showSeconds);
  const size = large ? 5 : 3.9;
  return (
    <div className="pomo-face" style={{ "--pomo-size": large ? "min(26rem, 58dvh)" : undefined } as React.CSSProperties}>
      <svg viewBox="0 0 120 120" aria-hidden>
        <circle className="pomo-track" cx="60" cy="60" r={RADIUS} />
        {left > 0 ? <circle className="pomo-progress" cx="60" cy="60" r={RADIUS} strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - left)} /> : null}
      </svg>
      <div className="relative text-center">
        <p className="text-sm font-bold" style={{ color: "var(--pomo-accent)" }}>{PHASE_LABEL[session.phase]}</p>
        {/* A timer role is not read out every second. */}
        <p role="timer" data-testid="pomo-time" className="pomo-digits mt-1" style={{ fontSize: `clamp(2rem, ${large ? "14vmin" : "18vw"}, ${text.length > 5 ? size * 0.7 : size}rem)` }}>{text}</p>
        <p className="mt-2 text-xs font-semibold" style={{ color: "var(--pomo-muted)" }}>
          {session.status === "running" && session.dueAt ? `Ends at ${clock(session.dueAt)}` : session.status === "paused" ? "Paused" : "Ready"}
        </p>
      </div>
    </div>
  );
}

function LastMessage({ state, onUndo }: { state: PomodoroState; onUndo: () => void }) {
  const { last, status, phase } = state.session;
  if (!last) return null;
  const counted = state.history.some((entry) => entry.id === last.sessionId);
  const next = status === "running" ? `Your ${PHASE_LABEL[phase].toLowerCase()} has started.` : `Start your ${phase === "focus" ? "next focus session" : PHASE_LABEL[phase].toLowerCase()} when you are ready.`;
  return (
    <div className="text-sm leading-6" data-testid="pomo-last">
      <p>
        <strong>{last.late ? `${PHASE_LABEL[last.phase]} finished at ${clock(last.endedAt)}, while you were away.` : `${PHASE_LABEL[last.phase]} finished.`}</strong> {next}
      </p>
      {last.late && last.phase === "focus" && counted ? <button type="button" className="pomo-button underline" onClick={onUndo}>I was not working. Do not count it.</button> : null}
    </div>
  );
}

export function TimerCard({ state, actions, large = false, toolbar }: { state: PomodoroState; actions: TimerActions; large?: boolean; toolbar: ReactNode }) {
  const store = getPomodoroStoreSafe();
  const { session, settings, tasks } = state;
  const { config } = settings;
  const { status, phase } = session;
  const next = nextPomodoroPhase({ phase, cycleDone: session.cycleDone, sessionsBeforeLongBreak: config.sessionsBeforeLongBreak }).phase;
  const rounds = config.sessionsBeforeLongBreak;
  const round = Math.min(rounds, session.cycleDone + (phase === "focus" ? 1 : 0));
  const openTasks = tasks.filter((task) => !task.done);
  const startLabel = status === "running" ? "Pause" : status === "paused" ? "Resume" : phase === "focus" ? "Start focus" : "Start break";
  const current = tasks.find((task) => task.id === settings.activeTaskId && !task.done);

  return (
    <div className={large ? "m-auto flex w-full max-w-3xl flex-col gap-3 py-2 text-center" : "flex flex-col gap-3 text-center"}>
      <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-between">
        <div role="group" aria-label="Session type" className="flex flex-wrap justify-center gap-1">
          {PHASES.map(({ id, icon: Icon }) => (
            <button key={id} type="button" className="pomo-button" aria-pressed={phase === id} onClick={() => actions.selectPhase(id)}>
              <Icon className="hidden h-4 w-4 sm:block" aria-hidden />{PHASE_LABEL[id]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-1">{toolbar}</div>
      </div>

      <Face session={session} showSeconds={settings.showSeconds} large={large} />

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" className="pomo-button pomo-primary" data-pomo-start onClick={actions.toggle}>
          {status === "running" ? <Pause className="h-5 w-5" aria-hidden /> : <Play className="h-5 w-5" aria-hidden />}{startLabel}
        </button>
        <div className="flex gap-1">
          <button type="button" className="pomo-button" onClick={actions.reset} disabled={status === "idle"} style={status === "idle" ? { opacity: 0.55 } : undefined}><RotateCcw className="h-4 w-4" aria-hidden />Reset</button>
          <button type="button" className="pomo-button" onClick={actions.skip}><SkipForward className="h-4 w-4" aria-hidden />Skip</button>
          <button type="button" className="pomo-button" aria-pressed={config.soundEnabled} onClick={() => store?.updateConfig({ soundEnabled: !config.soundEnabled })}>
            {config.soundEnabled ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}Sound
          </button>
        </div>
      </div>

      <LastMessage state={state} onUndo={actions.undoLast} />

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm">
        {openTasks.length ? (
          <label className="flex min-w-0 max-w-full items-center gap-2">
            <span className="shrink-0 font-semibold">Working on</span>
            <select className="pomo-select" value={current?.id ?? ""} onChange={(event) => store?.selectTask(event.target.value || null)}>
              <option value="">No task</option>
              {openTasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
            </select>
          </label>
        ) : large ? null : (
          <button type="button" className="pomo-button" onClick={actions.addTask}><Plus className="h-4 w-4" aria-hidden />Add a task (optional)</button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm" style={{ color: "var(--pomo-muted)" }}>
        <span className="flex flex-wrap gap-1.5" aria-hidden>
          {Array.from({ length: rounds }, (_, index) => <span key={index} className="pomo-dot" data-done={index < session.cycleDone} />)}
        </span>
        <span>Session {Math.max(1, round)} of {rounds}. Next: {PHASE_LABEL[next].toLowerCase()}, {formatMinutes(phaseSeconds(config, next) / 60)}</span>
      </div>
    </div>
  );
}

const getPomodoroStoreSafe = () => (typeof window === "undefined" ? null : getPomodoroStore());
