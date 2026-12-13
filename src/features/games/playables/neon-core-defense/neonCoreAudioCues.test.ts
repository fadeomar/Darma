import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { MAX_VOICES, MUSIC_FILE, MUSIC_MAX_GAIN, MUSIC_FADE_IN, MUSIC_FADE_OUT, SFX_CUES, selectVoiceToReplace, shotSfx } from "./neonCoreAudioCues";

describe("community audio manifest", () => {
  it("assigns distinct weapon events and variations", () => {
    const weapons = ["pulse", "rapid", "heavy"] as const;
    expect(new Set(weapons.map(shotSfx)).size).toBe(3);
    expect(new Set(weapons.flatMap((weapon) => SFX_CUES[weapon].files)).size).toBe(6);
    expect(SFX_CUES.rapid.duration).toBeLessThan(SFX_CUES.pulse.duration);
    expect(SFX_CUES.pulse.duration).toBeLessThan(SFX_CUES.heavy.duration);
  });
  it("separates equipment, power-up and upgrade", () => {
    expect(new Set([SFX_CUES.equip.files[0], SFX_CUES.powerUp.files[0], SFX_CUES.upgrade.files[0]]).size).toBe(3);
  });
  it("has local assets with valid playback bounds", () => {
    const root = resolve(process.cwd(), "public/audio/games/neon-core-defense");
    for (const cue of Object.values(SFX_CUES)) {
      expect(cue.duration).toBeGreaterThan(0);
      expect(cue.cooldown).toBeGreaterThan(0);
      expect(cue.gain).toBeGreaterThan(0);
      expect(cue.gain).toBeLessThanOrEqual(1);
      expect(cue.lowPassHz).toBeGreaterThanOrEqual(3000);
      expect(cue.lowPassHz).toBeLessThanOrEqual(8000);
      for (const file of cue.files) expect(existsSync(resolve(root, file)), file).toBe(true);
    }
    expect(existsSync(resolve(root, MUSIC_FILE))).toBe(true);
  });
  it("keeps the ambience and repeated sounds quieter than critical alerts", () => {
    expect(MUSIC_FILE).toBe("ambient-pulse.m4a");
    expect(MUSIC_MAX_GAIN).toBeLessThanOrEqual(0.16);
    expect(MUSIC_FADE_IN).toBeGreaterThanOrEqual(0.5);
    expect(MUSIC_FADE_OUT).toBeGreaterThan(0);
    expect(SFX_CUES.rapid.gain).toBeLessThan(SFX_CUES.pulse.gain);
    expect(SFX_CUES.hit.gain).toBeLessThan(SFX_CUES.kill.gain);
    expect(SFX_CUES.coreDamage.gain).toBeGreaterThan(SFX_CUES.heavy.gain);
    expect(SFX_CUES.rapid.cooldown).toBeGreaterThanOrEqual(0.10);
  });
  it("lets damage displace low priority combat but does not evict equal or higher alerts", () => {
    const full = Array.from({ length: MAX_VOICES }, () => 4);
    full[3] = 0;
    expect(selectVoiceToReplace(full, 5)).toBe(3);
    expect(selectVoiceToReplace(full, 0)).toBe(-1);
    expect(selectVoiceToReplace([1], 5)).toBe(-1);
    expect(selectVoiceToReplace(Array.from({ length: MAX_VOICES }, () => 5), 5)).toBe(-1);
  });
});
