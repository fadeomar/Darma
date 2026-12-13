/**
 * Neon Core Defense — locally hosted community CC0 audio and haptics.
 * No third-party runtime requests or new dependencies. Source credits live in public/audio.
 * Audio is lazy-loaded on the first trusted interaction; missing/unsupported audio
 * remains silent rather than blocking gameplay or replaying unwanted legacy beeps.
 */
import { AUDIO_ROOT, MAX_VOICES, MUSIC_FILE, MUSIC_MAX_GAIN, MUSIC_FADE_IN, MUSIC_FADE_OUT, SFX_CUES, selectVoiceToReplace } from "./neonCoreAudioCues";
import type { SfxId } from "./neonCoreAudioCues";
export type { SfxId } from "./neonCoreAudioCues";

export type AudioSettings = {
  music: boolean;
  sfx: boolean;
  musicVolume: number;
  sfxVolume: number;
};

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
export type NeonAudio = {
  unlock: () => void;
  applySettings: (settings: AudioSettings) => void;
  playSfx: (id: SfxId) => void;
  startMusic: () => void;
  stopMusic: () => void;
  suspend: () => void;
  resume: () => void;
  teardown: () => void;
};

type Voice = { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode; priority: number; id: SfxId };
const clamp01 = (n: number) => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;

function createEngine(): NeonAudio {
  let ctx: AudioContext | null = null;
  let musicGain: GainNode | null = null;
  let duckGain: GainNode | null = null;
  let duckUntil = 0;
  let sfxGain: GainNode | null = null;
  let music: AudioBufferSourceNode | null = null;
  let musicEnvelope: GainNode | null = null;
  let abort: AbortController | null = null;
  let musicWanted = false;
  let suspended = false;
  const buffers = new Map<string, AudioBuffer>();
  const loading = new Set<string>();
  const voices: Voice[] = [];
  const lastPlayed = new Map<SfxId, number>();
  const lastVariant = new Map<SfxId, number>();
  let settings: AudioSettings = { music: true, sfx: true, musicVolume: 0.5, sfxVolume: 0.7 };

  const applyGains = () => {
    if (!ctx || !musicGain || !sfxGain) return;
    const t = ctx.currentTime;
    musicGain.gain.cancelScheduledValues(t);
    musicGain.gain.setTargetAtTime(settings.music ? clamp01(settings.musicVolume) * MUSIC_MAX_GAIN : 0, t, 0.02);
    sfxGain.gain.cancelScheduledValues(t);
    sfxGain.gain.setTargetAtTime(settings.sfx ? clamp01(settings.sfxVolume) : 0, t, 0.01);
  };

  const stopMusic = (fade = false) => {
    if (!music) return;
    const source = music;
    const envelope = musicEnvelope;
    music = null;
    musicEnvelope = null;
    if (fade && ctx?.state === "running" && envelope) {
      const now = ctx.currentTime;
      envelope.gain.cancelScheduledValues(now);
      envelope.gain.setTargetAtTime(0, now, MUSIC_FADE_OUT / 5);
      try { source.stop(now + MUSIC_FADE_OUT); return; } catch { /* already stopped */ }
    }
    try { source.stop(); } catch { /* already stopped */ }
    source.disconnect();
    envelope?.disconnect();
  };

  const reconcileMusic = () => {
    if (!musicWanted || !settings.music) { stopMusic(); return; }
    if (!ctx || !musicGain || music || suspended || ctx.state !== "running") return;
    const buffer = buffers.get(MUSIC_FILE);
    if (!buffer) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const envelope = ctx.createGain();
    const now = ctx.currentTime;
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(1, now + MUSIC_FADE_IN);
    source.connect(envelope);
    envelope.connect(musicGain);
    source.onended = () => {
      if (music === source) { music = null; musicEnvelope = null; }
      source.disconnect();
      envelope.disconnect();
    };
    music = source;
    musicEnvelope = envelope;
    try { source.start(); } catch {
      music = null;
      musicEnvelope = null;
      source.disconnect();
      envelope.disconnect();
    }
  };

  const load = (context: AudioContext, file: string) => {
    if (buffers.has(file) || loading.has(file) || !abort) return;
    const signal = abort.signal;
    loading.add(file);
    void fetch(AUDIO_ROOT + file, { signal })
      .then((response) => {
        if (!response.ok) throw new Error("Audio unavailable");
        return response.arrayBuffer();
      })
      .then((data) => context.decodeAudioData(data))
      .then((buffer) => {
        if (ctx !== context || signal.aborted) return;
        buffers.set(file, buffer);
        if (file === MUSIC_FILE) reconcileMusic();
      })
      .catch(() => { /* Unsupported codec or missing asset: gameplay stays usable. */ })
      .finally(() => { if (ctx === context) loading.delete(file); });
  };

  const preload = (context: AudioContext) => {
    if (settings.sfx) for (const cue of Object.values(SFX_CUES)) for (const file of cue.files) load(context, file);
    if (settings.music && musicWanted) load(context, MUSIC_FILE);
  };

  const ensure = (): AudioContext | null => {
    if (typeof window === "undefined") return null;
    if (ctx) return ctx;
    const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const context = new Ctor();
      ctx = context;
      abort = new AbortController();
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 12;
      compressor.ratio.value = 4;
      const master = context.createGain();
      master.gain.value = 0.85;
      compressor.connect(master);
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = settings.music ? clamp01(settings.musicVolume) * MUSIC_MAX_GAIN : 0;
      duckGain = context.createGain();
      duckGain.gain.value = 1;
      musicGain.connect(duckGain);
      duckGain.connect(compressor);
      sfxGain = context.createGain();
      sfxGain.gain.value = settings.sfx ? clamp01(settings.sfxVolume) : 0;
      sfxGain.connect(compressor);
      return context;
    } catch { ctx = null; return null; }
  };

  const activate = (context: AudioContext) => {
    preload(context);
    if (context.state === "suspended") {
      void context.resume().then(() => {
        if (ctx === context && !suspended) reconcileMusic();
      }).catch(() => undefined);
    } else reconcileMusic();
  };

  const release = (voice: Voice) => {
    const index = voices.indexOf(voice);
    if (index !== -1) voices.splice(index, 1);
    voice.source.disconnect();
    voice.gain.disconnect();
    voice.filter.disconnect();
  };
  const stopVoice = (voice: Voice) => {
    try { voice.source.stop(); } catch { /* already stopped */ }
    release(voice);
  };

  return {
    unlock() {
      const context = ensure();
      suspended = false;
      if (context) activate(context);
    },
    applySettings(next) {
      settings = next;
      applyGains();
      if (ctx) preload(ctx);
      reconcileMusic();
      if (!settings.sfx) for (const voice of [...voices]) stopVoice(voice);
    },
    playSfx(id) {
      if (!settings.sfx || suspended || !ctx || ctx.state !== "running" || !sfxGain) return;
      const cue = SFX_CUES[id];
      const now = ctx.currentTime;
      if (now - (lastPlayed.get(id) ?? -Infinity) < cue.cooldown) return;
      // One sound per cue at a time. No asynchronous playback of stale events.
      if (voices.some((voice) => voice.id === id)) return;
      const available = cue.files.filter((file) => buffers.has(file));
      if (!available.length) return;
      let variant = Math.floor(Math.random() * available.length);
      if (available.length > 1 && variant === lastVariant.get(id)) variant = (variant + 1) % available.length;
      const buffer = buffers.get(available[variant]);
      if (!buffer) return;
      if (voices.length >= MAX_VOICES) {
        const index = selectVoiceToReplace(voices.map((voice) => voice.priority), cue.priority);
        if (index < 0) return;
        stopVoice(voices[index]);
      }
      try {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = cue.lowPassHz;
        filter.Q.value = 0.5;
        source.buffer = buffer;
        const rate = cue.priority <= 3 ? 0.97 + Math.random() * 0.06 : 1;
        source.playbackRate.value = rate;
        const length = Math.min(cue.duration, buffer.duration / rate);
        if (length <= 0) return;
        const fade = Math.min(0.025, length / 3);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(cue.gain, now + Math.min(0.003, length / 4));
        gain.gain.setValueAtTime(cue.gain, now + length - fade);
        gain.gain.linearRampToValueAtTime(0, now + length);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(sfxGain);
        const voice = { source, gain, filter, priority: cue.priority, id };
        source.onended = () => release(voice);
        source.start(now);
        source.stop(now + length);
        voices.push(voice);
        lastPlayed.set(id, now);
        lastVariant.set(id, variant);
        if (cue.priority >= 4 && duckGain && settings.music) {
          duckUntil = Math.max(duckUntil, now + length);
          duckGain.gain.cancelScheduledValues(now);
          duckGain.gain.setTargetAtTime(0.55, now, 0.05);
          duckGain.gain.setTargetAtTime(1, duckUntil, 0.25);
        }
      } catch { /* Audio failures never affect gameplay. */ }
    },
    startMusic() {
      musicWanted = true;
      if (ctx) preload(ctx);
      reconcileMusic();
    },
    stopMusic() {
      musicWanted = false;
      stopMusic(true);
    },
    suspend() {
      suspended = true;
      for (const voice of [...voices]) stopVoice(voice);
      if (ctx?.state === "running") void ctx.suspend().catch(() => undefined);
    },
    resume() {
      suspended = false;
      // Do not construct a context merely on a visibility event.
      if (ctx) activate(ctx);
    },
    teardown() {
      musicWanted = false;
      suspended = false;
      abort?.abort();
      abort = null;
      stopMusic();
      for (const voice of [...voices]) stopVoice(voice);
      buffers.clear();
      loading.clear();
      lastPlayed.clear();
      lastVariant.clear();
      const context = ctx;
      ctx = null;
      musicGain = null;
      duckGain = null;
      duckUntil = 0;
      sfxGain = null;
      if (context) void context.close().catch(() => undefined);
    },
  };
}

let engine: NeonAudio | null = null;
export function getNeonAudio(): NeonAudio {
  if (!engine) engine = createEngine();
  return engine;
}

let lastVibrate = 0;

/**
 * Fire a haptic pulse, guarded three ways so it can't spam: the setting must be on,
 * the device must support `navigator.vibrate`, and pulses are throttled to at most
 * one every 60 ms.
 */
export function vibrate(pattern: number | number[], enabled: boolean): void {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastVibrate < 60) return;
  lastVibrate = now;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some browsers throw if called outside a user gesture — ignore.
  }
}
