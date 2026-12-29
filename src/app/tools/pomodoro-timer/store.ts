import { POMODORO_PRESETS } from "./presets";
import {
  applyConfigToIdle,
  correctClock,
  createIdleSession,
  finishDue,
  isActive,
  pauseSession,
  resetSession,
  skipPhase,
  startSession,
} from "./session";
import {
  buildBackup,
  cleanText,
  defaultSettings,
  MAX_CUSTOM_PRESETS,
  MAX_TASKS,
  mergeHistory,
  migrateV2,
  parseHistory,
  parsePresets,
  parseSession,
  parseSettings,
  parseTasks,
  type PomodoroData,
} from "./storage";
import { clampConfig } from "./timer";
import type { PomodoroConfig, PomodoroDurations, PomodoroPreset, PomodoroSettings, PomodoroTask, TimerPhase, TimerSession } from "./types";

/**
 * One timer for the whole browser profile. localStorage is the shared record:
 * every change reads it first, applies one step, then writes it back, so tabs
 * cannot overwrite each other with old copies. Session ids are the history ids,
 * so a session cannot be recorded twice.
 */
export const LEGACY_HISTORY_KEY = "darma:pomodoro:v2:history";
export const LEGACY_SETTINGS_KEY = "darma:pomodoro:v2:settings";
export const RECOVERY_KEY = "darma:pomodoro:v3:recovery";
const VERSION = 3;
const PREFIX = "darma:pomodoro:v3:";

type Slices = PomodoroData & { session: TimerSession };
type SliceName = keyof Slices;
const SLICES: SliceName[] = ["settings", "tasks", "presets", "history", "session"];
export const sliceKey = (name: SliceName) => `${PREFIX}${name}`;

export type PomodoroState = Slices & {
  /** False when changes cannot be saved, so the page can say so. */
  saved: boolean;
  /** Some stored data could not be read. A copy is kept for download. */
  damaged: boolean;
};

type KeyValue = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type StoreEnv = { storage: KeyValue | null; now?: () => number; newId?: () => string };

function defaults(now: number): Slices {
  const settings = defaultSettings();
  return { settings, tasks: [], presets: [], history: [], session: createIdleSession(settings.config, now) };
}

export const SERVER_STATE: PomodoroState = { ...defaults(0), saved: true, damaged: false };

export type FinishResult = { finished: TimerPhase; next: TimerPhase; late: boolean; started: boolean; goalReached: boolean };
export type PomodoroStore = ReturnType<typeof createPomodoroStore>;

export function createPomodoroStore({ storage, now = Date.now, newId = () => crypto.randomUUID() }: StoreEnv) {
  const listeners = new Set<() => void>();
  /** Slices whose last write failed, or that a newer version owns. Memory is the record for these. */
  const memoryOnly = new Set<SliceName>();
  /** Saved by a newer release. Never overwritten. */
  const foreign = new Set<SliceName>();
  /** The stored text each slice was last read from or written as, to skip needless parsing. */
  const seen = new Map<SliceName, string>();
  let state: PomodoroState = { ...defaults(now()), saved: storage !== null, damaged: false };

  const emit = () => listeners.forEach((listener) => listener());

  function keepForRecovery(key: string, raw: string) {
    try {
      const kept = JSON.parse(storage?.getItem(RECOVERY_KEY) ?? "{}") as Record<string, string>;
      if (!kept[key]) storage?.setItem(RECOVERY_KEY, JSON.stringify({ ...kept, [key]: raw }));
    } catch {
      // No room for a copy. The original is only replaced by the next change.
    }
  }

  function parseSlice<K extends SliceName>(name: K, value: unknown): { value: Slices[K] | null; rejected: number } {
    const list = (result: { items: unknown[]; rejected: number }) => ({ value: result.items as Slices[K], rejected: result.rejected });
    if (name === "history") return list(parseHistory(value));
    if (name === "tasks") return list(parseTasks(value));
    if (name === "presets") return list(parsePresets(value));
    const parsed = name === "settings" ? parseSettings(value) : parseSession(value, now());
    return { value: parsed as Slices[K] | null, rejected: parsed ? 0 : 1 };
  }

  /** undefined: nothing stored. */
  function read<K extends SliceName>(name: K): Slices[K] | undefined {
    if (!storage || memoryOnly.has(name)) return undefined;
    let raw: string | null;
    try {
      raw = storage.getItem(sliceKey(name));
    } catch {
      return undefined;
    }
    if (raw === null || raw === seen.get(name)) return undefined;
    seen.set(name, raw);
    let envelope: { version?: unknown; data?: unknown } | null = null;
    try {
      envelope = JSON.parse(raw) as typeof envelope;
    } catch {
      // Handled below as damaged.
    }
    if (typeof envelope?.version === "number" && envelope.version > VERSION) {
      foreign.add(name);
      memoryOnly.add(name);
      state = { ...state, saved: false };
      return undefined;
    }
    const { value, rejected } = parseSlice(name, envelope?.data);
    if (rejected) {
      keepForRecovery(sliceKey(name), raw);
      state = { ...state, damaged: true };
    }
    return value ?? undefined;
  }

  function write(name: SliceName, value: unknown): boolean {
    if (!storage || foreign.has(name)) return false;
    try {
      const raw = JSON.stringify({ version: VERSION, data: value });
      storage.setItem(sliceKey(name), raw);
      seen.set(name, raw);
      memoryOnly.delete(name);
      return true;
    } catch {
      memoryOnly.add(name);
      return false;
    }
  }

  /** Pick up what other tabs saved. */
  function refresh() {
    for (const name of SLICES) {
      const value = read(name);
      if (value !== undefined && JSON.stringify(value) !== JSON.stringify(state[name])) state = { ...state, [name]: value };
    }
  }

  function commit(change: (current: PomodoroState) => Partial<Slices> | null): boolean {
    refresh();
    const patch = change(state);
    if (!patch) {
      emit();
      return false;
    }
    let saved = true;
    // History goes before the session: if the page dies in between, the same
    // session finishes again on return and its id stops a second record.
    for (const name of SLICES) {
      if (patch[name] === undefined || patch[name] === state[name]) continue;
      saved = write(name, patch[name]) && saved;
    }
    state = { ...state, ...patch, saved: saved && memoryOnly.size === 0 && storage !== null };
    emit();
    return true;
  }

  function readLegacy(key: string): unknown {
    try {
      const raw = storage?.getItem(key);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        keepForRecovery(key, raw);
        state = { ...state, damaged: true };
        return null;
      }
    } catch {
      return null;
    }
  }

  function load() {
    state = { ...defaults(now()), saved: storage !== null, damaged: false };
    memoryOnly.clear();
    foreign.clear();
    seen.clear();
    if (!storage) return;
    try {
      const probe = `${PREFIX}probe`;
      storage.setItem(probe, "1");
      storage.removeItem(probe);
    } catch {
      state = { ...state, saved: false };
    }
    let fresh = false;
    try {
      fresh = storage.getItem(sliceKey("settings")) === null && storage.getItem(sliceKey("history")) === null;
    } catch {
      return;
    }
    refresh();
    if (!fresh) return;
    const oldSettings = readLegacy(LEGACY_SETTINGS_KEY);
    const oldHistory = readLegacy(LEGACY_HISTORY_KEY);
    if (oldSettings === null && oldHistory === null) return;
    const { rejected, ...migrated } = migrateV2(oldSettings, oldHistory, now());
    if (rejected) {
      keepForRecovery(LEGACY_HISTORY_KEY, JSON.stringify(oldHistory));
      state = { ...state, damaged: true };
    }
    // The old keys stay as they are, so going back to the previous release loses nothing.
    commit(() => migrated);
  }

  /** Deleting must also reach the copy the previous version saved. */
  function forgetLegacy(ids: Set<string> | "all") {
    try {
      if (ids === "all") {
        storage?.removeItem(LEGACY_HISTORY_KEY);
        storage?.removeItem(RECOVERY_KEY);
        return;
      }
      const old = readLegacy(LEGACY_HISTORY_KEY);
      if (Array.isArray(old)) storage?.setItem(LEGACY_HISTORY_KEY, JSON.stringify(old.filter((entry) => !ids.has((entry as { id?: string } | null)?.id ?? ""))));
    } catch {
      // Storage is unavailable, so there is no old copy to reach.
    }
  }

  const activeTask = (current: PomodoroState) => {
    const task = current.tasks.find(({ id, done }) => id === current.settings.activeTaskId && !done);
    return { id: task?.id ?? null, title: task?.title ?? "" };
  };

  /** Confirmed actions name the session they were confirmed for. */
  const isStill = (current: PomodoroState, sessionId: string | null) => current.session.sessionId === sessionId;

  function withConfig(current: PomodoroState, config: PomodoroConfig, extra: Partial<PomodoroSettings> = {}): Partial<Slices> {
    const safe = clampConfig(config);
    return { settings: { ...current.settings, config: safe, ...extra }, session: applyConfigToIdle(current.session, safe) };
  }

  load();

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** A storage event from another tab. `null` means everything was cleared. */
    onExternalChange(key: string | null) {
      if (key === null) load();
      else if (key.startsWith(PREFIX)) refresh();
      else return;
      emit();
    },

    start: () => commit((current) => ({ session: startSession(current.session, now(), newId(), activeTask(current)) })),
    pause: () => commit((current) => ({ session: pauseSession(current.session, now()) })),
    reset: (sessionId: string | null) => commit((current) => (isStill(current, sessionId) ? { session: resetSession(current.session, current.settings.config, now()) } : null)),
    selectPhase: (phase: TimerPhase, sessionId: string | null) => commit((current) => (isStill(current, sessionId) ? { session: resetSession(current.session, current.settings.config, now(), phase) } : null)),
    skip: (sessionId: string | null) => commit((current) => {
      if (!isStill(current, sessionId)) return null;
      const { session, entry } = skipPhase(current.session, current.settings.config, now());
      return entry ? { session, history: mergeHistory([entry], current.history) } : { session };
    }),
    restartCycle: () => commit((current) => ({ session: { ...current.session, cycleDone: 0 } })),
    clearLast: () => commit((current) => (current.session.last ? { session: { ...current.session, last: null } } : null)),
    correctClock: (sessionId: string, expectedDueAt: number) => commit((current) => (isStill(current, sessionId) ? { session: correctClock(current.session, expectedDueAt) } : null)),

    /** Records a finished session. Null when there is nothing to do, or another tab did it. */
    finish(): FinishResult | null {
      let result: FinishResult | null = null;
      commit((current) => {
        const done = finishDue(current.session, current.settings.config, now(), newId(), activeTask(current));
        if (!done) return null;
        const history = mergeHistory([done.entry], current.history);
        const day = new Date(done.entry.endedAt).toDateString();
        const count = history.filter((entry) => entry.phase === "focus" && entry.status === "completed" && new Date(entry.endedAt).toDateString() === day).length;
        result = {
          finished: current.session.phase,
          next: done.session.phase,
          late: done.session.last?.late === true,
          started: done.session.status === "running",
          goalReached: current.session.phase === "focus" && count === current.settings.targetSessions,
        };
        return { history, session: done.session };
      });
      return result;
    },

    updateConfig: (patch: Partial<PomodoroConfig>) => commit((current) => {
      const durations = ["focusMinutes", "shortBreakMinutes", "longBreakMinutes", "sessionsBeforeLongBreak"] as const;
      const changed = durations.some((key) => patch[key] !== undefined && patch[key] !== current.settings.config[key]);
      return withConfig(current, { ...current.settings.config, ...patch }, changed ? { presetId: null } : {});
    }),
    updateSettings: (patch: Partial<Omit<PomodoroSettings, "config">>) => commit((current) => ({ settings: { ...current.settings, ...patch } })),

    /** Changes the lengths only. A session that has started keeps its own length. */
    applyDurations: (durations: PomodoroDurations, presetId: string | null) => commit((current) => {
      const { focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsBeforeLongBreak } = durations;
      return withConfig(current, { ...current.settings.config, focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsBeforeLongBreak }, { presetId });
    }),
    /** The rest of a preset: goal, auto-start and suggested task. Sound choices are personal, so they stay. */
    applyTemplateExtras: (preset: PomodoroPreset) => commit((current) => {
      const { autoStartBreaks, autoStartFocus } = preset.config;
      const patch = withConfig(current, { ...current.settings.config, autoStartBreaks, autoStartFocus }, { targetSessions: preset.targetSessions });
      if (!preset.task) return patch;
      const existing = current.tasks.find((task) => !task.done && task.title === preset.task);
      if (!existing && current.tasks.length >= MAX_TASKS) return patch;
      const task = existing ?? { id: `task-${newId()}`, title: preset.task, estimate: 0, done: false, createdAt: now() };
      return { ...patch, tasks: existing ? current.tasks : [...current.tasks, task], settings: { ...patch.settings!, activeTaskId: task.id } };
    }),
    savePreset: (preset: Omit<PomodoroPreset, "id"> & { id?: string }) => commit((current) => {
      const name = cleanText(preset.name, 60);
      if (!name) return null;
      const next: PomodoroPreset = { ...preset, name, id: preset.id ?? `custom-${newId()}`, config: clampConfig(preset.config) };
      const exists = current.presets.some(({ id }) => id === next.id);
      if (!exists && current.presets.length >= MAX_CUSTOM_PRESETS) return null;
      return { presets: exists ? current.presets.map((item) => (item.id === next.id ? next : item)) : [...current.presets, next] };
    }),
    deletePreset: (id: string) => commit((current) => ({
      presets: current.presets.filter((preset) => preset.id !== id),
      ...(current.settings.presetId === id ? { settings: { ...current.settings, presetId: null } } : {}),
    })),

    addTask(title: string, estimate = 0): boolean {
      return commit((current) => {
        const clean = cleanText(title);
        if (!clean || current.tasks.length >= MAX_TASKS) return null;
        const task: PomodoroTask = { id: `task-${newId()}`, title: clean, estimate, done: false, createdAt: now() };
        const useIt = !activeTask(current).id;
        return {
          tasks: [...current.tasks, task],
          ...(useIt ? { settings: { ...current.settings, activeTaskId: task.id }, session: retitle(current.session, task) } : {}),
        };
      });
    },
    /** Also moves a focus session that has started to the chosen task. */
    selectTask: (id: string | null) => commit((current) => {
      const task = current.tasks.find((item) => item.id === id) ?? null;
      return { settings: { ...current.settings, activeTaskId: task?.id ?? null }, session: retitle(current.session, task) };
    }),
    updateTask: (id: string, patch: Partial<Pick<PomodoroTask, "title" | "estimate" | "done">>) => commit((current) => {
      const title = patch.title === undefined ? undefined : cleanText(patch.title);
      if (title === "") return null;
      const tasks = current.tasks.map((task) => (task.id === id ? { ...task, ...patch, ...(title ? { title } : {}) } : task));
      const session = title && current.session.taskId === id ? { ...current.session, taskTitle: title } : current.session;
      const settings = patch.done && current.settings.activeTaskId === id ? { ...current.settings, activeTaskId: null } : current.settings;
      return { tasks, session, settings };
    }),
    deleteTask: (id: string) => commit((current) => ({
      tasks: current.tasks.filter((task) => task.id !== id),
      ...(current.settings.activeTaskId === id ? { settings: { ...current.settings, activeTaskId: null } } : {}),
    })),

    deleteEntries(ids: string[]) {
      const remove = new Set(ids);
      forgetLegacy(remove);
      commit((current) => ({ history: current.history.filter((entry) => !remove.has(entry.id)) }));
    },
    clearHistory() {
      forgetLegacy("all");
      commit(() => ({ history: [] }));
      state = { ...state, damaged: false };
      emit();
    },
    /** Removes everything this tool has saved, including the running timer. */
    eraseAll() {
      try {
        for (const key of [...SLICES.map(sliceKey), LEGACY_HISTORY_KEY, LEGACY_SETTINGS_KEY, RECOVERY_KEY]) storage?.removeItem(key);
      } catch {
        // Storage is unavailable, so only memory needs clearing.
      }
      load();
      emit();
    },
    backup: () => buildBackup({ settings: state.settings, tasks: state.tasks, presets: state.presets, history: state.history }, new Date(now())),
    recoveryCopy: () => {
      try {
        return storage?.getItem(RECOVERY_KEY) ?? null;
      } catch {
        return null;
      }
    },
    dismissDamaged() {
      state = { ...state, damaged: false };
      emit();
    },

    /**
     * Adds to, or replaces, what is saved. The running timer is never touched.
     * If any part cannot be saved, every part goes back to how it was.
     */
    importData(data: Partial<PomodoroData>, mode: "merge" | "replace"): boolean {
      refresh();
      const before = state;
      const merge = <T extends { id: string }>(mine: T[], theirs: T[] = [], max: number) => [...mine, ...theirs.filter((item) => !mine.some(({ id }) => id === item.id))].slice(0, max);
      commit((current) => {
        const settings = mode === "replace" && data.settings ? data.settings : current.settings;
        return {
          settings,
          tasks: mode === "replace" ? data.tasks ?? [] : merge(current.tasks, data.tasks, MAX_TASKS),
          presets: mode === "replace" ? data.presets ?? [] : merge(current.presets, data.presets, MAX_CUSTOM_PRESETS),
          history: mode === "replace" ? data.history ?? [] : mergeHistory(current.history, data.history ?? []),
          session: applyConfigToIdle(current.session, settings.config),
        };
      });
      if (state.saved || !before.saved) return true;
      for (const name of SLICES) write(name, before[name]);
      state = { ...before, saved: memoryOnly.size === 0 };
      emit();
      return false;
    },
  };
}

function retitle(session: TimerSession, task: PomodoroTask | null): TimerSession {
  if (!isActive(session) || session.phase !== "focus") return session;
  return { ...session, taskId: task?.id ?? null, taskTitle: task?.title ?? "" };
}

export const findPreset = (id: string | null, custom: PomodoroPreset[]): PomodoroPreset | undefined => [...custom, ...POMODORO_PRESETS].find((preset) => preset.id === id);
