/**
 * Endless Runner audio: short local effects through one master level, plus
 * optional wind that loads only when it is switched on. Any failure means
 * silence, never a blocked game. The shared synth used by other games is untouched.
 */

export const AUDIO_ROOT = "/audio/games/endless-runner/";

export type Cue = "start" | "jump" | "land" | "slide" | "drop" | "coin" | "hit" | "shield" | "milestone" | "over";

/** `gapMs` is the shortest time between two plays. `voices` caps overlap. */
export const CUES: Record<Cue, { gain: number; gapMs: number; voices: number; vary: number }> = {
  start: { gain: 0.7, gapMs: 200, voices: 1, vary: 0 },
  jump: { gain: 0.6, gapMs: 90, voices: 2, vary: 0.05 },
  land: { gain: 0.5, gapMs: 90, voices: 2, vary: 0.06 },
  slide: { gain: 0.6, gapMs: 120, voices: 1, vary: 0.05 },
  drop: { gain: 0.55, gapMs: 120, voices: 1, vary: 0.04 },
  coin: { gain: 0.6, gapMs: 55, voices: 3, vary: 0.04 },
  hit: { gain: 0.9, gapMs: 200, voices: 1, vary: 0 },
  shield: { gain: 0.6, gapMs: 200, voices: 1, vary: 0 },
  milestone: { gain: 0.7, gapMs: 400, voices: 1, vary: 0 },
  over: { gain: 0.9, gapMs: 400, voices: 1, vary: 0 },
};

const MAX_VOICES = 8;

export type RunnerAudio = {
  /** Fetches the effects without creating an audio device. */
  preload: () => void;
  /** Call from a user gesture. Safe to repeat. */
  unlock: () => void;
  play: (cue: Cue) => void;
  setLevels: (effects: number, ambience: number, muted: boolean) => void;
  /** False suspends everything: paused, hidden or not playing. */
  setActive: (active: boolean) => void;
  debug: () => { state: string; voices: number };
  dispose: () => void;
};

export function createRunnerAudio(): RunnerAudio {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let effectsBus: GainNode | null = null;
  let ambienceBus: GainNode | null = null;
  let ambienceSource: AudioBufferSourceNode | null = null;
  let ambienceLoading = false;
  let levels = { effects: 0.6, ambience: 0, muted: false };
  let active = true;
  let disposed = false;
  const files = new Map<string, Promise<ArrayBuffer | null>>();
  const buffers = new Map<string, AudioBuffer>();
  const voices = new Map<AudioBufferSourceNode, Cue>();
  const lastPlayed = new Map<Cue, number>();

  const fetchFile = (name: string) => {
    let pending = files.get(name);
    if (!pending) {
      pending = fetch(`${AUDIO_ROOT}${name}.wav`)
        .then((response) => (response.ok ? response.arrayBuffer() : null))
        .catch(() => null);
      files.set(name, pending);
    }
    return pending;
  };

  const decode = async (name: string) => {
    const known = buffers.get(name);
    if (known) return known;
    const data = await fetchFile(name);
    if (!data || !context || disposed) return null;
    try {
      // decodeAudioData takes ownership of its input, so pass a copy.
      const buffer = await context.decodeAudioData(data.slice(0));
      buffers.set(name, buffer);
      return buffer;
    } catch {
      return null;
    }
  };

  const syncAmbience = async () => {
    const wanted = levels.ambience > 0 && !levels.muted;
    if (!wanted || !context || ambienceSource || ambienceLoading) return;
    ambienceLoading = true;
    const buffer = await decode("ambience");
    ambienceLoading = false;
    if (!buffer || disposed || !context || !ambienceBus || ambienceSource) return;
    ambienceSource = context.createBufferSource();
    ambienceSource.buffer = buffer;
    ambienceSource.loop = true;
    ambienceSource.connect(ambienceBus);
    ambienceSource.start();
  };

  const applyLevels = () => {
    if (!context || !master || !effectsBus || !ambienceBus) return;
    const now = context.currentTime;
    master.gain.setTargetAtTime(levels.muted ? 0 : 1, now, 0.015);
    effectsBus.gain.setTargetAtTime(levels.effects, now, 0.03);
    ambienceBus.gain.setTargetAtTime(levels.ambience, now, 0.25);
    void syncAmbience();
  };

  const syncState = () => {
    if (!context || context.state === "closed") return;
    const change = active ? context.resume() : context.suspend();
    void change.catch(() => undefined);
  };

  return {
    preload() {
      (Object.keys(CUES) as Cue[]).forEach((cue) => void fetchFile(cue));
    },
    unlock() {
      if (disposed) return;
      if (!context) {
        const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Context) return;
        try {
          context = new Context();
        } catch {
          return;
        }
        master = context.createGain();
        effectsBus = context.createGain();
        ambienceBus = context.createGain();
        ambienceBus.gain.value = 0;
        effectsBus.connect(master);
        ambienceBus.connect(master);
        // Several effects can land together. The limiter stops them clipping.
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -9;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.12;
        master.connect(limiter);
        limiter.connect(context.destination);
        (Object.keys(CUES) as Cue[]).forEach((cue) => void decode(cue));
      }
      applyLevels();
      syncState();
    },
    play(cue) {
      if (!context || !effectsBus || levels.muted || levels.effects <= 0 || !active) return;
      const spec = CUES[cue];
      const buffer = buffers.get(cue);
      // A sound that is not ready would arrive late, which is worse than silence.
      if (!buffer) return;
      const now = performance.now();
      if (now - (lastPlayed.get(cue) ?? -Infinity) < spec.gapMs) return;
      let same = 0;
      voices.forEach((playing) => {
        if (playing === cue) same += 1;
      });
      if (same >= spec.voices || voices.size >= MAX_VOICES) return;
      lastPlayed.set(cue, now);

      const source = context.createBufferSource();
      const level = context.createGain();
      level.gain.value = spec.gain;
      source.buffer = buffer;
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spec.vary;
      source.connect(level);
      level.connect(effectsBus);
      voices.set(source, cue);
      source.onended = () => {
        voices.delete(source);
        source.disconnect();
        level.disconnect();
      };
      source.start();
    },
    setLevels(effects, ambience, muted) {
      levels = { effects, ambience, muted };
      applyLevels();
    },
    setActive(next) {
      active = next;
      syncState();
    },
    debug: () => ({ state: context?.state ?? "none", voices: voices.size }),
    dispose() {
      disposed = true;
      voices.forEach((_, source) => {
        source.onended = null;
        try {
          source.stop();
        } catch {
          // It had already ended.
        }
      });
      voices.clear();
      ambienceSource?.stop();
      ambienceSource = null;
      if (context && context.state !== "closed") void context.close().catch(() => undefined);
      context = null;
    },
  };
}
