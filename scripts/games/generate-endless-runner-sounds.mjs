// Generates the Endless Runner sound effects as small mono 16-bit WAV files.
//
// They are original, made from shaped noise and soft tones, with no melody and no
// third-party recordings. Released as CC0. WAV is used because every supported
// browser can decode it, including older Safari.
//
// Run with: node scripts/games/generate-endless-runner-sounds.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RATE = 22050;
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "public", "audio", "games", "endless-runner");

let seed = 20261229;
const noise = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return seed / 2147483648;
};
const track = (seconds) => new Float32Array(Math.round(seconds * RATE));

/** Fast rise, smooth fall. `peak` is where the loudest point sits, from 0 to 1. */
const swell = (t, peak, power = 2) => (t < peak ? Math.sin((t / peak) * (Math.PI / 2)) : Math.pow(1 - (t - peak) / (1 - peak), power));

/** Noise through a moving band-pass filter: wind, cloth, grass and dirt. */
function brush(buffer, { at = 0, length, from, to, q = 1, level, peak = 0.3, power = 2, grain = 0 }) {
  let low = 0;
  let band = 0;
  const start = Math.round(at * RATE);
  const count = Math.round(length * RATE);
  let flutter = 1;
  for (let i = 0; i < count && start + i < buffer.length; i += 1) {
    const t = i / count;
    const f = 2 * Math.sin((Math.PI * (from + (to - from) * t)) / RATE);
    if (grain && i % Math.round(RATE / grain) === 0) flutter = 0.45 + Math.abs(noise()) * 0.55;
    const high = noise() - low - band / q;
    band += f * high;
    low += f * band;
    buffer[start + i] += band * level * swell(t, peak, power) * flutter;
  }
}

/** A soft tone that can fall in pitch, for weight or a gentle ring. */
function body(buffer, { at = 0, length, from, to = from, level, attack = 0.004, power = 3 }) {
  let phase = 0;
  const start = Math.round(at * RATE);
  const count = Math.round(length * RATE);
  for (let i = 0; i < count && start + i < buffer.length; i += 1) {
    const t = i / count;
    phase += (2 * Math.PI * (to + (from - to) * Math.pow(1 - t, 3))) / RATE;
    buffer[start + i] += Math.sin(phase) * level * Math.min(1, i / RATE / attack) * Math.pow(1 - t, power);
  }
}

const cues = {
  start: () => {
    const b = track(0.26);
    brush(b, { length: 0.24, from: 500, to: 1500, level: 0.5, peak: 0.55 });
    body(b, { at: 0.03, length: 0.2, from: 330, to: 392, level: 0.3, attack: 0.02 });
    return [b, 0.5];
  },
  jump: () => {
    const b = track(0.2);
    brush(b, { length: 0.19, from: 480, to: 1900, q: 1.4, level: 0.7, peak: 0.3 });
    return [b, 0.42];
  },
  land: () => {
    const b = track(0.15);
    body(b, { length: 0.12, from: 150, to: 68, level: 0.7 });
    brush(b, { length: 0.1, from: 900, to: 350, level: 0.5, peak: 0.05, power: 3 });
    return [b, 0.46];
  },
  slide: () => {
    const b = track(0.3);
    brush(b, { length: 0.29, from: 1700, to: 900, level: 0.6, peak: 0.18, grain: 130 });
    brush(b, { length: 0.26, from: 420, to: 260, level: 0.4, peak: 0.2, grain: 70 });
    return [b, 0.36];
  },
  drop: () => {
    const b = track(0.2);
    brush(b, { length: 0.19, from: 1700, to: 380, q: 1.5, level: 0.7, peak: 0.25 });
    return [b, 0.4];
  },
  // A struck wooden token: two short, inharmonic partials rather than a musical note.
  coin: () => {
    const b = track(0.14);
    body(b, { length: 0.13, from: 1180, level: 0.5, attack: 0.002, power: 4 });
    body(b, { length: 0.08, from: 1930, level: 0.22, attack: 0.002, power: 5 });
    brush(b, { length: 0.02, from: 2600, to: 1800, level: 0.3, peak: 0.1 });
    return [b, 0.34];
  },
  hit: () => {
    const b = track(0.28);
    body(b, { length: 0.24, from: 210, to: 62, level: 0.9 });
    brush(b, { length: 0.16, from: 700, to: 200, level: 0.9, peak: 0.04, power: 3 });
    brush(b, { at: 0.09, length: 0.16, from: 1300, to: 600, level: 0.25, peak: 0.2, grain: 60 });
    return [b, 0.62];
  },
  shield: () => {
    const b = track(0.28);
    brush(b, { length: 0.27, from: 900, to: 2300, q: 3, level: 0.5, peak: 0.6 });
    return [b, 0.24];
  },
  milestone: () => {
    const b = track(0.36);
    for (const [at, from] of [[0, 560], [0.09, 790]]) {
      body(b, { at, length: 0.22, from, level: 0.4, attack: 0.003, power: 4 });
      body(b, { at, length: 0.1, from: from * 2.76, level: 0.12, attack: 0.002, power: 5 });
    }
    brush(b, { length: 0.34, from: 900, to: 2000, level: 0.2, peak: 0.6 });
    return [b, 0.4];
  },
  over: () => {
    const b = track(0.6);
    body(b, { length: 0.34, from: 170, to: 52, level: 0.9 });
    brush(b, { length: 0.55, from: 800, to: 180, level: 0.7, peak: 0.08, power: 2.4, grain: 45 });
    return [b, 0.52];
  },
};

/** Six seconds of wind in leaves. The end is blended into the start so it loops cleanly. */
function ambience() {
  const seconds = 6;
  const fade = 1.2;
  const raw = track(seconds + fade);
  let low = 0;
  let band = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const t = i / RATE;
    const gust = 0.55 + 0.3 * Math.sin((2 * Math.PI * t) / 6) + 0.15 * Math.sin((2 * Math.PI * t) / 2);
    const f = 2 * Math.sin((Math.PI * (320 + 260 * gust)) / RATE);
    const high = noise() - low - band / 0.8;
    band += f * high;
    low += f * band;
    raw[i] = band * gust;
  }
  const loop = track(seconds);
  const overlap = Math.round(fade * RATE);
  for (let i = 0; i < loop.length; i += 1) {
    const t = i / overlap;
    loop[i] = t < 1 ? raw[i] * Math.sqrt(t) + raw[loop.length + i] * Math.sqrt(1 - t) : raw[i];
  }
  return [loop, 0.3];
}

function wav(samples, peakTarget, fadeEnds = true) {
  const peak = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0) || 1;
  const fade = Math.round(0.006 * RATE);
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, i) => {
    const edge = fadeEnds ? Math.min(1, (samples.length - 1 - i) / fade) : 1;
    buffer.writeInt16LE(Math.round((sample / peak) * peakTarget * edge * 32767), 44 + i * 2);
  });
  return buffer;
}

mkdirSync(out, { recursive: true });
let total = 0;
for (const [name, make] of [...Object.entries(cues), ["ambience", ambience]]) {
  const [samples, level] = make();
  const file = wav(samples, level, name !== "ambience");
  if (name !== "ambience") total += file.length;
  writeFileSync(join(out, `${name}.wav`), file);
  const rms = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length) / samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0) * level;
  console.log(`${name.padEnd(10)} ${(samples.length / RATE).toFixed(2)}s  peak ${level.toFixed(2)}  rms ${rms.toFixed(3)}  ${(file.length / 1024).toFixed(1)} KB`);
}
console.log(`effects total ${(total / 1024).toFixed(1)} KB (ambience is separate and only loads when switched on)`);
