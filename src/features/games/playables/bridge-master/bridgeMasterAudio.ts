/**
 * Bridge Master audio: recorded files only, hosted locally. No synthesis.
 *
 * A cue with an empty file list is silent and makes no network request. Add a
 * file under public/audio/games/bridge-master/, list it here and record its
 * source and licence in CREDITS.md in that folder.
 */

export const AUDIO_ROOT = "/audio/games/bridge-master/";

export type CueId = "grow" | "release" | "land" | "perfect" | "fall" | "over" | "click";

export const CUES: Record<CueId, { files: readonly string[]; gain: number }> = {
  // Deliberately silent: it would repeat on every turn.
  grow: { files: [], gain: 0.25 },
  release: { files: ["impactWood_light_000.ogg", "impactWood_light_002.ogg"], gain: 0.4 },
  land: { files: ["impactPlank_medium_000.ogg", "impactPlank_medium_002.ogg"], gain: 0.6 },
  perfect: { files: ["confirmation_001.ogg"], gain: 0.2 },
  fall: { files: ["minimize_007.ogg"], gain: 0.18 },
  over: { files: ["impactSoft_heavy_000.ogg"], gain: 0.4 },
  click: { files: ["click_002.ogg"], gain: 0.2 },
};

export const AMBIENCE_FILE: string | null = null;
/** The ambience stays a bed under the effects, even at full slider. */
export const AMBIENCE_MAX_GAIN = 0.35;

export const HAS_EFFECTS = Object.values(CUES).some((cue) => cue.files.length > 0);
export const HAS_AMBIENCE = AMBIENCE_FILE !== null;

export type BridgeAudio = {
  /** Call from a user gesture. Safe to call repeatedly. */
  unlock: () => void;
  play: (cue: CueId) => void;
  setLevels: (effects: number, ambience: number, muted: boolean) => void;
  setActive: (active: boolean) => void;
  dispose: () => void;
};

export function createBridgeAudio(): BridgeAudio {
  let context: AudioContext | null = null;
  let effectsBus: GainNode | null = null;
  let ambienceBus: GainNode | null = null;
  let ambienceSource: AudioBufferSourceNode | null = null;
  let levels = { effects: 0.5, ambience: 0.3, muted: false };
  let active = true;
  let disposed = false;
  const buffers = new Map<string, Promise<AudioBuffer | null>>();

  const load = (file: string) => {
    let pending = buffers.get(file);
    if (!pending) {
      pending = fetch(AUDIO_ROOT + file)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(file))))
        .then((data) => context!.decodeAudioData(data))
        .catch(() => null);
      buffers.set(file, pending);
    }
    return pending;
  };

  const applyLevels = () => {
    if (!context || !effectsBus || !ambienceBus) return;
    const now = context.currentTime;
    effectsBus.gain.setTargetAtTime(levels.muted ? 0 : levels.effects, now, 0.03);
    ambienceBus.gain.setTargetAtTime(levels.muted || !active ? 0 : levels.ambience * AMBIENCE_MAX_GAIN, now, 0.3);
  };

  const startAmbience = async () => {
    if (!AMBIENCE_FILE || ambienceSource) return;
    const buffer = await load(AMBIENCE_FILE);
    if (!buffer || disposed || !context || !ambienceBus || ambienceSource) return;
    ambienceSource = context.createBufferSource();
    ambienceSource.buffer = buffer;
    ambienceSource.loop = true;
    ambienceSource.connect(ambienceBus);
    ambienceSource.start();
  };

  return {
    unlock() {
      if (disposed || (!HAS_EFFECTS && !HAS_AMBIENCE)) return;
      if (!context) {
        const Context = window.AudioContext;
        if (!Context) return;
        context = new Context();
        effectsBus = context.createGain();
        ambienceBus = context.createGain();
        ambienceBus.gain.value = 0;
        effectsBus.connect(context.destination);
        ambienceBus.connect(context.destination);
        applyLevels();
        Object.values(CUES).forEach((cue) => cue.files.forEach((file) => void load(file)));
      }
      void context.resume();
      void startAmbience();
    },
    play(cue) {
      const { files, gain } = CUES[cue];
      if (!context || !effectsBus || levels.muted || !active || files.length === 0) return;
      const file = files[Math.floor(Math.random() * files.length)];
      const startedAt = context.currentTime;
      void load(file).then((buffer) => {
        // A sound that arrives late is worse than silence.
        if (!buffer || !context || !effectsBus || context.currentTime - startedAt > 0.25) return;
        const source = context.createBufferSource();
        const level = context.createGain();
        level.gain.value = gain;
        source.buffer = buffer;
        source.connect(level);
        level.connect(effectsBus);
        source.start();
      });
    },
    setLevels(effects, ambience, muted) {
      levels = { effects, ambience, muted };
      applyLevels();
    },
    setActive(next) {
      active = next;
      applyLevels();
    },
    dispose() {
      disposed = true;
      ambienceSource?.stop();
      ambienceSource = null;
      void context?.close();
      context = null;
    },
  };
}
