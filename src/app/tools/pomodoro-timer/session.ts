import { nextPomodoroPhase, phaseSeconds, shouldAutoStart } from "./timer";
import type { PomodoroConfig, PomodoroSessionEntry, TimerPhase, TimerSession } from "./types";

/** Hidden tabs may only wake once a minute, so a small delay is normal. */
export const LATE_AFTER_MS = 90_000;
/** A cycle left alone for this long starts again from its first session. */
export const STALE_CYCLE_MS = 4 * 60 * 60 * 1000;
const CLOCK_TOLERANCE_MS = 5_000;

type TaskRef = { id: string | null; title: string };

export function createIdleSession(config: PomodoroConfig, now: number, phase: TimerPhase = "focus", cycleDone = 0): TimerSession {
  const durationMs = phaseSeconds(config, phase) * 1000;
  return {
    phase,
    status: "idle",
    sessionId: null,
    durationMs,
    startedAt: null,
    dueAt: null,
    remainingMs: durationMs,
    cycleDone,
    taskId: null,
    taskTitle: "",
    updatedAt: now,
    last: null,
  };
}

export function isActive(session: TimerSession): boolean {
  return session.status !== "idle";
}

export function remainingMsAt(session: TimerSession, now: number): number {
  if (session.status !== "running" || session.dueAt === null) return session.remainingMs;
  return Math.min(session.durationMs, Math.max(0, session.dueAt - now));
}

export function startSession(session: TimerSession, now: number, id: string, task: TaskRef): TimerSession {
  if (session.status === "running" || session.remainingMs <= 0) return session;
  if (session.status === "paused") {
    return { ...session, status: "running", dueAt: now + session.remainingMs, updatedAt: now };
  }
  const stale = session.phase === "focus" && now - session.updatedAt > STALE_CYCLE_MS;
  return {
    ...session,
    status: "running",
    sessionId: id,
    startedAt: now,
    dueAt: now + session.remainingMs,
    cycleDone: stale ? 0 : session.cycleDone,
    taskId: task.id,
    taskTitle: task.title,
    updatedAt: now,
    last: null,
  };
}

export function pauseSession(session: TimerSession, now: number): TimerSession {
  if (session.status !== "running") return session;
  const remainingMs = remainingMsAt(session, now);
  // Already over: let finishDue record it instead of freezing it at zero.
  if (remainingMs <= 0) return session;
  return { ...session, status: "paused", remainingMs, dueAt: null, updatedAt: now };
}

/** Back to the start of a phase. Nothing is recorded. */
export function resetSession(session: TimerSession, config: PomodoroConfig, now: number, phase: TimerPhase = session.phase): TimerSession {
  return createIdleSession(config, now, phase, session.cycleDone);
}

/** Settings changes only reach a timer that has not started. */
export function applyConfigToIdle(session: TimerSession, config: PomodoroConfig): TimerSession {
  if (isActive(session)) return session;
  const durationMs = phaseSeconds(config, session.phase) * 1000;
  return durationMs === session.durationMs ? session : { ...session, durationMs, remainingMs: durationMs };
}

function toEntry(session: TimerSession, endedAt: number, elapsedMs: number, status: "completed" | "skipped", id: string): PomodoroSessionEntry {
  const focus = session.phase === "focus";
  return {
    id,
    phase: session.phase,
    task: focus ? session.taskTitle : "",
    ...(focus && session.taskId ? { taskId: session.taskId } : {}),
    startedAt: new Date(Math.min(session.startedAt ?? endedAt, endedAt)).toISOString(),
    endedAt: new Date(endedAt).toISOString(),
    plannedSeconds: Math.round(session.durationMs / 1000),
    elapsedSeconds: Math.round(elapsedMs / 1000),
    status,
  };
}

export function skipPhase(session: TimerSession, config: PomodoroConfig, now: number): { session: TimerSession; entry: PomodoroSessionEntry | null } {
  const elapsed = session.durationMs - remainingMsAt(session, now);
  const nextPhase: TimerPhase = session.phase === "focus" ? "shortBreak" : "focus";
  const cycleDone = session.phase === "longBreak" ? 0 : session.cycleDone;
  return {
    // Passing over something that never started is not worth a record.
    entry: session.sessionId ? toEntry(session, now, elapsed, "skipped", session.sessionId) : null,
    session: createIdleSession(config, now, nextPhase, cycleDone),
  };
}

/**
 * Finish a running session whose time is up. It is recorded once, at the time
 * it really ended, and later sessions are never invented for time spent away.
 */
export function finishDue(session: TimerSession, config: PomodoroConfig, now: number, nextId: string, nextTask: TaskRef): { session: TimerSession; entry: PomodoroSessionEntry } | null {
  if (session.status !== "running" || session.dueAt === null || !session.sessionId || now < session.dueAt) return null;
  const endedAt = session.dueAt;
  const late = now - endedAt > LATE_AFTER_MS;
  const next = nextPomodoroPhase({ phase: session.phase, cycleDone: session.cycleDone, sessionsBeforeLongBreak: config.sessionsBeforeLongBreak });
  const last = { sessionId: session.sessionId, phase: session.phase, endedAt, late };
  const idle: TimerSession = { ...createIdleSession(config, now, next.phase, next.cycleDone), last };
  const entry = toEntry(session, endedAt, session.durationMs, "completed", session.sessionId);
  if (late || !shouldAutoStart(next.phase, config)) return { entry, session: idle };
  return { entry, session: { ...startSession(idle, now, nextId, nextTask), last } };
}

/**
 * The device clock moved backwards, which would add time to the countdown.
 * `expectedDueAt` comes from a clock that cannot be changed. Running this
 * twice, for example from two tabs, has no further effect.
 *
 * A forward jump looks the same as the device sleeping, so it counts as time passing.
 */
export function correctClock(session: TimerSession, expectedDueAt: number): TimerSession {
  if (session.status !== "running" || session.dueAt === null) return session;
  if (session.dueAt - expectedDueAt <= CLOCK_TOLERANCE_MS) return session;
  const shift = session.dueAt - expectedDueAt;
  return { ...session, dueAt: expectedDueAt, startedAt: session.startedAt === null ? null : session.startedAt - shift };
}

/** A restored session cannot have more time left than it started with. */
export function repairRestored(session: TimerSession, now: number): TimerSession {
  if (session.status !== "running" || session.dueAt === null) return session;
  const excess = session.dueAt - now - session.durationMs;
  if (excess <= 0) return session;
  return { ...session, dueAt: session.dueAt - excess, startedAt: now };
}
