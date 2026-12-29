/**
 * Local-only persistence. Storage can be blocked, full or hold damaged data, so
 * every read and write is guarded and the game falls back to memory.
 */

export const STORAGE_KEY = "darma:endless-runner:v2";
/** V1 keys. Read only: V1 scores used a different formula and are never overwritten. */
export const LEGACY_BEST_KEY = "darma:endless-runner:best-score";
export const LEGACY_MUTE_KEY = "darma:endless-runner:muted";

export const MAX_SCORE = 10_000_000;
export const RECENT_RUNS = 5;

export type RunResult = {
  score: number;
  distance: number;
  coins: number;
  milestonePoints: number;
  activeMs: number;
};

export type RunnerSave = {
  version: 2;
  /** Best completed V2 run. */
  best: number;
  /** Best score from the V1 formula, shown separately because it is not comparable. */
  legacyBest: number | null;
  recent: RunResult[];
  /** True once the player has cleared both a jump and a slide hazard. */
  learned: boolean;
  effectsVolume: number;
  ambienceVolume: number;
  /** This game's own mute choice, carried over from V1. */
  muted: boolean;
};

export const DEFAULT_SAVE: RunnerSave = {
  version: 2,
  best: 0,
  legacyBest: null,
  recent: [],
  learned: false,
  effectsVolume: 0.6,
  ambienceVolume: 0,
  muted: false,
};

function whole(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.min(MAX_SCORE, Math.floor(value)) : 0;
}

function volume(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

function parseRun(value: unknown): RunResult | null {
  if (!value || typeof value !== "object") return null;
  const run = value as Record<string, unknown>;
  return {
    score: whole(run.score),
    distance: whole(run.distance),
    coins: whole(run.coins),
    milestonePoints: whole(run.milestonePoints),
    activeMs: whole(run.activeMs),
  };
}

export function parseLegacyBest(raw: string | null): number | null {
  if (raw === null || !/^\d{1,15}$/.test(raw.trim())) return null;
  const value = whole(Number(raw.trim()));
  return value > 0 ? value : null;
}

export function parseSave(raw: string | null, legacyBest: string | null = null, legacyMuted: string | null = null): RunnerSave {
  const base: RunnerSave = {
    ...DEFAULT_SAVE,
    recent: [],
    legacyBest: parseLegacyBest(legacyBest),
    muted: legacyMuted === "true",
  };
  if (!raw) return base;
  try {
    const data = JSON.parse(raw) as Record<string, unknown> | null;
    if (!data || typeof data !== "object" || data.version !== 2) return base;
    return {
      version: 2,
      best: whole(data.best),
      legacyBest: base.legacyBest,
      recent: Array.isArray(data.recent)
        ? data.recent.map(parseRun).filter((run): run is RunResult => run !== null).slice(0, RECENT_RUNS)
        : [],
      learned: data.learned === true,
      effectsVolume: volume(data.effectsVolume, DEFAULT_SAVE.effectsVolume),
      ambienceVolume: volume(data.ambienceVolume, DEFAULT_SAVE.ambienceVolume),
      muted: data.muted === true,
    };
  } catch {
    return base;
  }
}

export function readSave(): RunnerSave {
  const read = (key: string) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  return parseSave(read(STORAGE_KEY), read(LEGACY_BEST_KEY), read(LEGACY_MUTE_KEY));
}

/** Returns false when the browser refused to save, so the UI can say so. */
export function writeSave(save: RunnerSave): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Adds a completed run. A tie is not a new best. */
export function recordRun(save: RunnerSave, run: RunResult): { save: RunnerSave; newBest: boolean } {
  const newBest = run.score > save.best;
  return {
    newBest,
    save: { ...save, best: newBest ? whole(run.score) : save.best, recent: [run, ...save.recent].slice(0, RECENT_RUNS) },
  };
}

/** Clears V2 records only. Settings and the V1 record stay. */
export function resetRecords(save: RunnerSave): RunnerSave {
  return { ...save, best: 0, recent: [] };
}
