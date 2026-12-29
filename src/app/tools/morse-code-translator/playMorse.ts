import { timings } from "./morse";

export const MAX_SECONDS = 120;
const RATE = 22_050;
const TONE = 600;
const FADE = Math.round(0.004 * RATE); // A short fade stops each tone from clicking.

/** Plays the message and returns a function that stops it. Synthesis adapted from Delphi Tools (0BSD). */
export function playMorse(code: string, wordsPerMinute: number, onEnd: () => void) {
  const steps = timings(code, wordsPerMinute);
  const seconds = steps.reduce((sum, step) => sum + step.ms, 0) / 1000;
  if (!seconds) throw new Error("There is nothing to play.");
  if (seconds > MAX_SECONDS) throw new Error("This message takes more than two minutes to play. Shorten it or choose a faster speed.");
  if (typeof AudioContext === "undefined") throw new Error("This browser cannot play the sound. You can still copy the code.");
  const context = new AudioContext();
  const buffer = context.createBuffer(1, Math.ceil(seconds * RATE) + steps.length, RATE);
  const samples = buffer.getChannelData(0);
  let at = 0;
  for (const { on, ms } of steps) {
    const count = Math.round(ms / 1000 * RATE);
    if (on) for (let i = 0; i < count; i++) samples[at + i] = Math.sin(2 * Math.PI * TONE * i / RATE) * Math.min(1, i / FADE, (count - i) / FADE) * 0.4;
    at += count;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    void context.close();
    onEnd();
  };
  source.onended = finish;
  // Stopping straight away closes the sound before it has started, which is fine.
  context.resume().catch(() => {});
  source.start();
  return () => { source.stop(); finish(); };
}
