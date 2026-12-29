import { localDateKey } from "./timer";
import type { PomodoroSessionEntry, SessionStatus, TimerPhase } from "./types";

export type RangeId = "today" | "7" | "30" | "custom";
export type HistoryFilter = { range: RangeId; from: string; to: string; phase: TimerPhase | "all"; status: SessionStatus | "all"; task: string };
export type DayTotal = { key: string; minutes: number; sessions: number };

export const DEFAULT_FILTER: HistoryFilter = { range: "7", from: "", to: "", phase: "all", status: "all", task: "" };

function addDays(date: Date, days: number): Date {
  // Calendar days, not 24-hour steps, so clock changes do not skip or repeat a day.
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function parseDay(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return localDateKey(date) === key ? date : null;
}

/** First and last local day, both included. Null while a custom range is incomplete or reversed. */
export function resolveRange(filter: Pick<HistoryFilter, "range" | "from" | "to">, now: Date): { from: string; to: string } | null {
  const today = localDateKey(now);
  if (filter.range === "today") return { from: today, to: today };
  if (filter.range !== "custom") return { from: localDateKey(addDays(now, 1 - Number(filter.range))), to: today };
  if (!parseDay(filter.from) || !parseDay(filter.to) || filter.from > filter.to) return null;
  return { from: filter.from, to: filter.to };
}

/** A session belongs to the day it ended, in the device's current time zone. */
export const entryDay = (entry: PomodoroSessionEntry) => localDateKey(new Date(entry.endedAt));

export function filterHistory(history: PomodoroSessionEntry[], filter: HistoryFilter, now: Date): PomodoroSessionEntry[] {
  const range = resolveRange(filter, now);
  if (!range) return [];
  const task = filter.task.trim().toLocaleLowerCase();
  return history.filter((entry) => {
    const day = entryDay(entry);
    return day >= range.from && day <= range.to
      && (filter.phase === "all" || entry.phase === filter.phase)
      && (filter.status === "all" || entry.status === filter.status)
      && (!task || entry.task.toLocaleLowerCase().includes(task));
  });
}

const isFocus = (entry: PomodoroSessionEntry) => entry.phase === "focus" && entry.status === "completed";

export function summarize(entries: PomodoroSessionEntry[]) {
  const focus = entries.filter(isFocus);
  return {
    minutes: Math.round(focus.reduce((sum, entry) => sum + entry.elapsedSeconds, 0) / 60),
    sessions: focus.length,
    days: new Set(focus.map(entryDay)).size,
    skipped: entries.filter((entry) => entry.status === "skipped").length,
  };
}

/** One total per day in the range, including empty days. Long ranges become weeks. */
export function focusByDay(entries: PomodoroSessionEntry[], range: { from: string; to: string }): { unit: "day" | "week"; totals: DayTotal[] } {
  const seconds = new Map<string, { seconds: number; sessions: number }>();
  for (const entry of entries.filter(isFocus)) {
    const key = entryDay(entry);
    const total = seconds.get(key) ?? { seconds: 0, sessions: 0 };
    seconds.set(key, { seconds: total.seconds + entry.elapsedSeconds, sessions: total.sessions + 1 });
  }
  const days: DayTotal[] = [];
  const start = parseDay(range.from)!;
  // Two years is far more than the stored history can fill.
  for (let i = 0; i < 731; i++) {
    const key = localDateKey(addDays(start, i));
    if (key > range.to) break;
    const total = seconds.get(key);
    days.push({ key, minutes: total ? total.seconds / 60 : 0, sessions: total?.sessions ?? 0 });
  }
  const round = (day: DayTotal) => ({ ...day, minutes: Math.round(day.minutes) });
  if (days.length <= 31) return { unit: "day", totals: days.map(round) };
  const weeks: DayTotal[] = [];
  days.forEach((day, index) => {
    if (index % 7 === 0) weeks.push({ ...day });
    else {
      const week = weeks[weeks.length - 1];
      week.minutes += day.minutes;
      week.sessions += day.sessions;
    }
  });
  return { unit: "week", totals: weeks.map(round) };
}

export function countByTask(history: PomodoroSessionEntry[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of history) if (entry.taskId && isFocus(entry)) counts.set(entry.taskId, (counts.get(entry.taskId) ?? 0) + 1);
  return counts;
}

export function formatMinutes(minutes: number): string {
  const whole = Math.round(minutes);
  if (whole < 60) return `${whole} min`;
  return whole % 60 ? `${Math.floor(whole / 60)} h ${whole % 60} min` : `${whole / 60} h`;
}

/** A shared link holds the four lengths and nothing personal. */
export function cycleLink(origin: string, c: { focusMinutes: number; shortBreakMinutes: number; longBreakMinutes: number; sessionsBeforeLongBreak: number }): string {
  return `${origin}/tools/pomodoro-timer#cycle=${[c.focusMinutes, c.shortBreakMinutes, c.longBreakMinutes, c.sessionsBeforeLongBreak].join("-")}`;
}

export function parseCycleHash(hash: string) {
  const match = /^#cycle=(\d{1,3}(?:\.\d{1,2})?)-(\d{1,2}(?:\.\d{1,2})?)-(\d{1,3}(?:\.\d{1,2})?)-(\d{1,2})$/.exec(hash);
  if (!match) return null;
  const [focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsBeforeLongBreak] = match.slice(1).map(Number);
  const valid = focusMinutes >= 1 && focusMinutes <= 180 && shortBreakMinutes >= 1 && shortBreakMinutes <= 60 && longBreakMinutes >= 1 && longBreakMinutes <= 120 && sessionsBeforeLongBreak >= 1 && sessionsBeforeLongBreak <= 12;
  return valid ? { focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsBeforeLongBreak } : null;
}
