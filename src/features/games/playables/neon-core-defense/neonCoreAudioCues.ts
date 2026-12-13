import type { WeaponId } from "./neonCoreTypes";

/** Local CC0 assets. Playback caps are initial mix targets, not edited masters. */
export const AUDIO_ROOT = "/audio/games/neon-core-defense/";
export const MUSIC_FILE = "ambient-pulse.m4a";
/** Music is an ambience bed, even when the user slider is at maximum. */
export const MUSIC_MAX_GAIN = 0.16;
export const MUSIC_FADE_IN = 0.8;
export const MUSIC_FADE_OUT = 0.28;
export const MAX_VOICES = 6;
export type Cue = {
  files: readonly string[];
  gain: number;
  duration: number;
  cooldown: number;
  priority: number;
  lowPassHz: number;
};
export const SFX_CUES = {
  pulse: { files: ["pulse-1.ogg", "pulse-2.ogg"], gain: 0.18, duration: 0.14, cooldown: 0.11, priority: 1, lowPassHz: 4000 },
  rapid: { files: ["rapid-1.ogg", "rapid-2.ogg"], gain: 0.1, duration: 0.08, cooldown: 0.1, priority: 1, lowPassHz: 3000 },
  heavy: { files: ["heavy-1.ogg", "heavy-2.ogg"], gain: 0.25, duration: 0.3, cooldown: 0.18, priority: 2, lowPassHz: 5000 },
  hit: { files: ["hit-1.ogg", "hit-2.ogg"], gain: 0.08, duration: 0.09, cooldown: 0.16, priority: 0, lowPassHz: 3000 },
  kill: { files: ["kill-1.ogg"], gain: 0.3, duration: 0.27, cooldown: 0.18, priority: 3, lowPassHz: 4500 },
  coreDamage: { files: ["core-damage.ogg"], gain: 0.65, duration: 0.42, cooldown: 0.24, priority: 5, lowPassHz: 6500 },
  powerUp: { files: ["power-up.ogg"], gain: 0.45, duration: 0.45, cooldown: 0.22, priority: 4, lowPassHz: 6500 },
  equip: { files: ["equip.ogg"], gain: 0.2, duration: 0.18, cooldown: 0.18, priority: 2, lowPassHz: 5000 },
  upgrade: { files: ["upgrade.ogg"], gain: 0.45, duration: 0.55, cooldown: 0.25, priority: 4, lowPassHz: 6500 },
  wave: { files: ["wave.ogg"], gain: 0.4, duration: 0.65, cooldown: 0.35, priority: 4, lowPassHz: 5500 },
  achievement: { files: ["achievement.wav"], gain: 0.5, duration: 1.77, cooldown: 0.5, priority: 5, lowPassHz: 7000 },
  gameOver: { files: ["game-over.wav"], gain: 0.48, duration: 1.65, cooldown: 0.5, priority: 6, lowPassHz: 6500 },
} satisfies Record<string, Cue>;
export type SfxId = keyof typeof SFX_CUES;
export function shotSfx(weapon: WeaponId): SfxId {
  return weapon;
}

/** Lower priority combat cues yield to important alerts when the mix is full. */
export function selectVoiceToReplace(priorities: readonly number[], next: number): number {
  if (priorities.length < MAX_VOICES) return -1;
  let index = -1;
  let lowest = next;
  for (let i = 0; i < priorities.length; i += 1) {
    if (priorities[i] < lowest) { lowest = priorities[i]; index = i; }
  }
  return index;
}
