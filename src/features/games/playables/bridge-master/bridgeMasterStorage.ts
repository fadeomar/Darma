/** Local-only persistence: best score and this game's own settings. */

export const STORAGE_KEY = "darma.game.bridge-master.v1";

export type BridgeSettings = {
  /** "hold": press and hold. "tap": one press starts the bridge, the next stops it. */
  control: "hold" | "tap";
  effectsVolume: number;
  ambienceVolume: number;
};

export type BridgeSave = { best: number; settings: BridgeSettings };

export const DEFAULT_SAVE: BridgeSave = {
  best: 0,
  settings: { control: "hold", effectsVolume: 0.5, ambienceVolume: 0.3 },
};

function volume(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

export function parseSave(raw: string | null): BridgeSave {
  if (!raw) return DEFAULT_SAVE;
  try {
    const data = JSON.parse(raw) as { best?: unknown; settings?: Partial<BridgeSettings> } | null;
    const best = typeof data?.best === "number" && Number.isFinite(data.best) && data.best > 0 ? Math.floor(data.best) : 0;
    return {
      best,
      settings: {
        control: data?.settings?.control === "tap" ? "tap" : "hold",
        effectsVolume: volume(data?.settings?.effectsVolume, DEFAULT_SAVE.settings.effectsVolume),
        ambienceVolume: volume(data?.settings?.ambienceVolume, DEFAULT_SAVE.settings.ambienceVolume),
      },
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

export function readSave(): BridgeSave {
  try {
    return parseSave(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_SAVE;
  }
}

export function writeSave(save: BridgeSave): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Storage can be blocked or full. The game still works without it.
  }
}
