import type { WeaponId } from "./neonCoreTypes";

/** Local CC0 assets. Playback caps are initial mix targets, not edited masters. */
export const AUDIO_ROOT = "/audio/games/neon-core-defense/";
export const MUSIC_FILE = "music.mp3";
export const MAX_VOICES = 8;
export type Cue = {
  files: readonly string[];
  gain: number;
  duration: number;
  cooldown: number;
  priority: number;
};
export const SFX_CUES = {
  pulse: { files: ["pulse-1.ogg", "pulse-2.ogg"], gain: 0.24, duration: 0.14, cooldown: 0.08, priority: 1 },
  rapid: { files: ["rapid-1.ogg", "rapid-2.ogg"], gain: 0.16, duration: 0.08, cooldown: 0.065, priority: 1 },
  heavy: { files: ["heavy-1.ogg", "heavy-2.ogg"], gain: 0.38, duration: 0.30, cooldown: 0.14, priority: 2 },
  hit: { files: ["hit-1.ogg", "hit-2.ogg"], gain: 0.12, duration: 0.09, cooldown: 0.10, priority: 0 },
  kill: { files: ["kill-1.ogg"], gain: 0.42, duration: 0.27, cooldown: 0.12, priority: 3 },
  coreDamage: { files: ["core-damage.ogg"], gain: 0.75, duration: 0.42, cooldown: 0.22, priority: 5 },
  powerUp: { files: ["power-up.ogg"], gain: 0.60, duration: 0.45, cooldown: 0.20, priority: 4 },
  equip: { files: ["equip.ogg"], gain: 0.25, duration: 0.18, cooldown: 0.16, priority: 2 },
  upgrade: { files: ["upgrade.ogg"], gain: 0.60, duration: 0.55, cooldown: 0.25, priority: 4 },
  wave: { files: ["wave.ogg"], gain: 0.55, duration: 0.74, cooldown: 0.30, priority: 4 },
  achievement: { files: ["achievement.wav"], gain: 0.70, duration: 1.77, cooldown: 0.50, priority: 5 },
  gameOver: { files: ["game-over.wav"], gain: 0.65, duration: 1.65, cooldown: 0.50, priority: 6 },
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
