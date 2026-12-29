import type { AlertSound } from "./types";

/** Notes made in the browser, so there are no sound files to load or license. [frequency, start, length, strength] */
const NOTES: Record<AlertSound, { type: OscillatorType; notes: [number, number, number, number][] }> = {
  chime: { type: "sine", notes: [[523.25, 0, 1.1, 0.8], [659.25, 0.22, 1.1, 0.7], [783.99, 0.44, 1.4, 0.7]] },
  bell: { type: "sine", notes: [[880, 0, 2, 0.8], [2217, 0, 0.8, 0.18], [3520, 0, 0.4, 0.08]] },
  wood: { type: "triangle", notes: [[620, 0, 0.12, 1], [620, 0.24, 0.12, 1], [830, 0.48, 0.16, 1]] },
  classic: { type: "sine", notes: [[740, 0, 0.38, 0.8], [988, 0.4, 0.42, 0.8]] },
};

export const SOUND_LABEL: Record<AlertSound, string> = { chime: "Soft chime", bell: "Bell", wood: "Wood taps", classic: "Two beeps" };

let context: AudioContext | null = null;

/** Browsers only allow sound after a click or key press, so Start calls this. */
export function unlockSound() {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    context ??= new Context();
    if (context.state !== "running") void context.resume().catch(() => undefined);
  } catch {
    context = null;
  }
}

export const canPlaySound = () => context !== null;

export function playSound(sound: AlertSound, volume: number) {
  if (!context || volume <= 0) return;
  try {
    if (context.state !== "running") void context.resume().catch(() => undefined);
    const { type, notes } = NOTES[sound];
    const at = context.currentTime + 0.03;
    for (const [frequency, start, length, strength] of notes) {
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.type = type;
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at + start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, Math.min(1, volume) * strength * 0.3), at + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + start + length);
      tone.connect(gain).connect(context.destination);
      tone.start(at + start);
      tone.stop(at + start + length + 0.05);
    }
  } catch {
    // The page and its title still show that the session ended.
  }
}

export type NotificationState = NotificationPermission | "unsupported";
export const notificationState = (): NotificationState => (typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported");

export async function askForNotifications(): Promise<NotificationState> {
  if (notificationState() === "unsupported") return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return notificationState();
  }
}

export function notify(title: string, body: string): boolean {
  if (notificationState() !== "granted") return false;
  try {
    const notification = new Notification(title, { body, tag: "darma-pomodoro" });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return true;
  } catch {
    // Chrome on Android only allows notifications from a service worker.
    return false;
  }
}
