import { DEFAULT_POMODORO_PRESET_ID, POMODORO_PRESETS } from "./presets";
import { createIdleSession, repairRestored } from "./session";
import { clampConfig, DEFAULT_CONFIG, summarizeHistory } from "./timer";
import type {
  AlertSound,
  PomodoroConfig,
  PomodoroPreset,
  PomodoroSessionEntry,
  PomodoroSettings,
  PomodoroTask,
  PomodoroTheme,
  TimerPhase,
  TimerSession,
} from "./types";

export const MAX_HISTORY = 2000;
export const MAX_TASKS = 100;
export const MAX_CUSTOM_PRESETS = 30;
export const MAX_TITLE = 200;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const BACKUP_FORMAT = "darma-pomodoro-backup";

export const SOUNDS: AlertSound[] = ["chime", "bell", "wood", "classic"];
export const THEMES: PomodoroTheme[] = ["classic", "forest", "ocean", "sunrise", "night"];
const PHASES: TimerPhase[] = ["focus", "shortBreak", "longBreak"];
const DAY_SECONDS = 86_400;

type Dict = Record<string, unknown>;
const isDict = (value: unknown): value is Dict => typeof value === "object" && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function cleanText(value: unknown, max = MAX_TITLE): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
}

function cleanId(value: unknown): string {
  return typeof value === "string" && /^[\w:.-]{1,100}$/.test(value) ? value : "";
}

function wholeNumber(value: unknown, min: number, max: number, fallback: number): number {
  return finite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

export function parseConfig(value: unknown): PomodoroConfig {
  const raw = isDict(value) ? value : {};
  const pick = <K extends keyof PomodoroConfig>(key: K) => (typeof raw[key] === typeof DEFAULT_CONFIG[key] ? raw[key] : DEFAULT_CONFIG[key]) as PomodoroConfig[K];
  return clampConfig({
    focusMinutes: pick("focusMinutes"),
    shortBreakMinutes: pick("shortBreakMinutes"),
    longBreakMinutes: pick("longBreakMinutes"),
    sessionsBeforeLongBreak: pick("sessionsBeforeLongBreak"),
    autoStartBreaks: pick("autoStartBreaks"),
    autoStartFocus: pick("autoStartFocus"),
    soundEnabled: pick("soundEnabled"),
    volume: pick("volume"),
    notificationsEnabled: pick("notificationsEnabled"),
  });
}

export function defaultSettings(): PomodoroSettings {
  return {
    config: { ...DEFAULT_CONFIG },
    targetSessions: 4,
    presetId: DEFAULT_POMODORO_PRESET_ID,
    activeTaskId: null,
    sound: "chime",
    theme: "classic",
    showSeconds: true,
    keepAwake: false,
    shortcuts: true,
    favoriteHintDismissed: false,
  };
}

export function parseSettings(value: unknown): PomodoroSettings | null {
  if (!isDict(value) || !isDict(value.config)) return null;
  const base = defaultSettings();
  const flag = (key: "showSeconds" | "keepAwake" | "shortcuts" | "favoriteHintDismissed") => (typeof value[key] === "boolean" ? (value[key] as boolean) : base[key]);
  return {
    config: parseConfig(value.config),
    targetSessions: wholeNumber(value.targetSessions, 1, 24, 4),
    presetId: cleanId(value.presetId) || null,
    activeTaskId: cleanId(value.activeTaskId) || null,
    sound: SOUNDS.includes(value.sound as AlertSound) ? (value.sound as AlertSound) : base.sound,
    theme: THEMES.includes(value.theme as PomodoroTheme) ? (value.theme as PomodoroTheme) : base.theme,
    showSeconds: flag("showSeconds"),
    keepAwake: flag("keepAwake"),
    shortcuts: flag("shortcuts"),
    favoriteHintDismissed: flag("favoriteHintDismissed"),
  };
}

export function parseEntry(value: unknown): PomodoroSessionEntry | null {
  if (!isDict(value)) return null;
  const id = cleanId(value.id);
  const start = typeof value.startedAt === "string" ? Date.parse(value.startedAt) : NaN;
  const end = typeof value.endedAt === "string" ? Date.parse(value.endedAt) : NaN;
  if (!id || !PHASES.includes(value.phase as TimerPhase) || Number.isNaN(start) || Number.isNaN(end)) return null;
  if (value.status !== "completed" && value.status !== "skipped") return null;
  if (!finite(value.plannedSeconds) || !finite(value.elapsedSeconds)) return null;
  if (value.plannedSeconds <= 0 || value.plannedSeconds > DAY_SECONDS || value.elapsedSeconds < 0) return null;
  const taskId = cleanId(value.taskId);
  return {
    id,
    phase: value.phase as TimerPhase,
    task: cleanText(value.task),
    ...(taskId ? { taskId } : {}),
    startedAt: new Date(start).toISOString(),
    endedAt: new Date(end).toISOString(),
    plannedSeconds: value.plannedSeconds,
    elapsedSeconds: Math.min(value.elapsedSeconds, value.plannedSeconds),
    status: value.status,
  };
}

/** Newest first, one record per id, within the storage limit. */
export function mergeHistory(...lists: PomodoroSessionEntry[][]): PomodoroSessionEntry[] {
  const byId = new Map<string, PomodoroSessionEntry>();
  for (const entry of lists.flat()) if (!byId.has(entry.id)) byId.set(entry.id, entry);
  return [...byId.values()].sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt)).slice(0, MAX_HISTORY);
}

function parseList<T>(value: unknown, parse: (item: unknown) => T | null): { items: T[]; rejected: number } {
  if (!Array.isArray(value)) return { items: [], rejected: value === undefined ? 0 : 1 };
  const items = value.map(parse).filter((item): item is T => item !== null);
  return { items, rejected: value.length - items.length };
}

export function parseHistory(value: unknown) {
  const { items, rejected } = parseList(value, parseEntry);
  return { items: mergeHistory(items), rejected };
}

export function parseTask(value: unknown): PomodoroTask | null {
  if (!isDict(value)) return null;
  const id = cleanId(value.id);
  const title = cleanText(value.title);
  if (!id || !title) return null;
  return { id, title, estimate: wholeNumber(value.estimate, 0, 24, 0), done: value.done === true, createdAt: finite(value.createdAt) ? value.createdAt : 0 };
}

export function parsePreset(value: unknown): PomodoroPreset | null {
  if (!isDict(value) || !isDict(value.config)) return null;
  const id = cleanId(value.id);
  const name = cleanText(value.name, 60);
  if (!id.startsWith("custom-") || !name) return null;
  return { id, name, description: cleanText(value.description), task: cleanText(value.task), targetSessions: wholeNumber(value.targetSessions, 1, 24, 4), config: parseConfig(value.config) };
}

const uniqueById = <T extends { id: string }>(items: T[], max: number) => [...new Map(items.map((item) => [item.id, item])).values()].slice(0, max);
export const parseTasks = (value: unknown) => {
  const { items, rejected } = parseList(value, parseTask);
  return { items: uniqueById(items, MAX_TASKS), rejected };
};
export const parsePresets = (value: unknown) => {
  const { items, rejected } = parseList(value, parsePreset);
  return { items: uniqueById(items, MAX_CUSTOM_PRESETS), rejected };
};

/** Returns null for anything impossible, so a damaged timer starts fresh instead of misbehaving. */
export function parseSession(value: unknown, now: number): TimerSession | null {
  if (!isDict(value) || !PHASES.includes(value.phase as TimerPhase)) return null;
  const { status, durationMs, remainingMs, startedAt, dueAt, updatedAt } = value;
  if (status !== "idle" && status !== "running" && status !== "paused") return null;
  if (!finite(durationMs) || durationMs <= 0 || durationMs > DAY_SECONDS * 1000) return null;
  if (!finite(remainingMs) || remainingMs < 0 || remainingMs > durationMs) return null;
  const sessionId = cleanId(value.sessionId) || null;
  if (status !== "idle" && (!sessionId || !finite(startedAt))) return null;
  if (status === "running" && (!finite(dueAt) || Math.abs(dueAt - (startedAt as number)) > 366 * DAY_SECONDS * 1000)) return null;
  const last = isDict(value.last) && cleanId(value.last.sessionId) && PHASES.includes(value.last.phase as TimerPhase) && finite(value.last.endedAt)
    ? { sessionId: cleanId(value.last.sessionId), phase: value.last.phase as TimerPhase, endedAt: value.last.endedAt, late: value.last.late === true }
    : null;
  return repairRestored({
    phase: value.phase as TimerPhase,
    status,
    sessionId: status === "idle" ? null : sessionId,
    durationMs,
    remainingMs,
    startedAt: status === "idle" ? null : (startedAt as number),
    dueAt: status === "running" ? (dueAt as number) : null,
    cycleDone: wholeNumber(value.cycleDone, 0, 12, 0),
    taskId: cleanId(value.taskId) || null,
    taskTitle: cleanText(value.taskTitle),
    updatedAt: finite(updatedAt) ? updatedAt : now,
    last,
  }, now);
}

export type PomodoroData = {
  settings: PomodoroSettings;
  tasks: PomodoroTask[];
  presets: PomodoroPreset[];
  history: PomodoroSessionEntry[];
};

/** Turn what the previous version saved into the current shape. */
export function migrateV2(rawSettings: unknown, rawHistory: unknown, now: number): PomodoroData & { session: TimerSession; rejected: number } {
  const { items: history, rejected } = parseHistory(rawHistory ?? []);
  const settings = parseSettings(rawSettings) ?? defaultSettings();
  // The previous version had one beep. Keep the sound people already know.
  if (isDict(rawSettings)) settings.sound = "classic";
  const { focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsBeforeLongBreak } = settings.config;
  settings.presetId = POMODORO_PRESETS.find(({ config }) => config.focusMinutes === focusMinutes && config.shortBreakMinutes === shortBreakMinutes && config.longBreakMinutes === longBreakMinutes && config.sessionsBeforeLongBreak === sessionsBeforeLongBreak)?.id ?? null;
  const title = isDict(rawSettings) ? cleanText(rawSettings.task) : "";
  const tasks: PomodoroTask[] = [];
  // Every preset used to fill in a sample task. Only keep one the person typed.
  if (title && !POMODORO_PRESETS.some((preset) => preset.task === title)) {
    tasks.push({ id: "task-v2", title, estimate: 0, done: false, createdAt: now });
    settings.activeTaskId = "task-v2";
  }
  const today = summarizeHistory(history, new Date(now)).completedFocusSessions;
  return { settings, tasks, presets: [], history, rejected, session: createIdleSession(settings.config, now, "focus", today % sessionsBeforeLongBreak) };
}

export function buildBackup(data: PomodoroData, now: Date): string {
  return `${JSON.stringify({ format: BACKUP_FORMAT, version: 1, exportedAt: now.toISOString(), ...data }, null, 2)}\n`;
}

export type ImportResult =
  | { ok: true; data: Partial<PomodoroData>; rejected: number }
  | { ok: false; error: string };

/** Reads a backup, or the JSON report and history the previous version exported. Changes nothing. */
export function parseBackup(text: string): ImportResult {
  if (new Blob([text]).size > MAX_IMPORT_BYTES) return { ok: false, error: "That file is larger than 5 MB, so it is not a Pomodoro backup." };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file could not be read. Choose the .json backup you downloaded from this page." };
  }
  if (Array.isArray(raw)) raw = { history: raw, generatedAt: "" };
  if (!isDict(raw)) return { ok: false, error: "That file is not a Pomodoro backup." };
  const backup = raw.format === BACKUP_FORMAT;
  if (!backup && !(typeof raw.generatedAt === "string" && Array.isArray(raw.history))) return { ok: false, error: "That file is not a Pomodoro backup." };
  if (backup && raw.version !== 1) return { ok: false, error: "That backup was made by a newer version of this tool. Reload the page and try again." };
  const history = parseHistory(raw.history);
  const tasks = parseTasks(raw.tasks);
  const presets = parsePresets(raw.presets);
  const settings = parseSettings(backup ? raw.settings : null);
  if (!settings && !history.items.length && !tasks.items.length && !presets.items.length) return { ok: false, error: "No usable sessions, tasks or settings were found in that file." };
  return {
    ok: true,
    rejected: history.rejected + tasks.rejected + presets.rejected,
    data: { history: history.items, tasks: tasks.items, presets: presets.items, ...(settings ? { settings } : {}) },
  };
}
