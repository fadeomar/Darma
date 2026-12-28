// Rate definitions and drop-frame arithmetic adapted from Delphi Tools (0BSD).
export const rates = [
  { id: "23.976", label: "23.976 NDF", nominal: 24, exact: 24000 / 1001, drop: 0 },
  { id: "24", label: "24", nominal: 24, exact: 24, drop: 0 },
  { id: "25", label: "25", nominal: 25, exact: 25, drop: 0 },
  { id: "29.97ndf", label: "29.97 NDF", nominal: 30, exact: 30000 / 1001, drop: 0 },
  { id: "29.97df", label: "29.97 DF", nominal: 30, exact: 30000 / 1001, drop: 2 },
  { id: "30", label: "30", nominal: 30, exact: 30, drop: 0 },
  { id: "50", label: "50", nominal: 50, exact: 50, drop: 0 },
  { id: "59.94ndf", label: "59.94 NDF", nominal: 60, exact: 60000 / 1001, drop: 0 },
  { id: "59.94df", label: "59.94 DF", nominal: 60, exact: 60000 / 1001, drop: 4 },
  { id: "60", label: "60", nominal: 60, exact: 60, drop: 0 },
] as const;

export type Rate = (typeof rates)[number];
export const MAX_FRAMES = 100_000_000;
const pad = (number: number) => String(number).padStart(2, "0");

export function parseTimecode(input: string, rate: Rate) {
  const value = input.trim();
  if (/^-?\d{1,9}$/.test(value)) return checkedFrames(Number(value));
  const match = /^(-?)(\d{1,6}):(\d{2}):(\d{2})([:;])(\d{2})$/.exec(value);
  if (!match) throw new Error("Enter a frame count or a timecode such as 00:01:30:12.");
  const [, sign, h, m, s, delimiter, f] = match;
  const hours = Number(h);
  const minutes = Number(m);
  const seconds = Number(s);
  const frame = Number(f);
  if (rate.drop && delimiter !== ";") throw new Error("Use a semicolon before frames in drop-frame mode.");
  if (!rate.drop && delimiter !== ":") throw new Error("Use a colon before frames in non-drop-frame mode.");
  if (minutes > 59 || seconds > 59 || frame >= rate.nominal) {
    throw new Error(`Minutes and seconds must be 00–59. Frames must be 00–${pad(rate.nominal - 1)}.`);
  }
  if (rate.drop && minutes % 10 !== 0 && seconds === 0 && frame < rate.drop) {
    throw new Error(`This drop-frame label is skipped. The first label in this minute ends in ;${pad(rate.drop)}.`);
  }
  const elapsedMinutes = hours * 60 + minutes;
  const nominal = (elapsedMinutes * 60 + seconds) * rate.nominal + frame;
  const dropped = rate.drop * (elapsedMinutes - Math.floor(elapsedMinutes / 10));
  return checkedFrames((nominal - dropped) * (sign ? -1 : 1));
}

export function checkedFrames(value: number) {
  if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_FRAMES) {
    throw new Error("Use a result within ±100,000,000 frames.");
  }
  return value || 0;
}

export function formatTimecode(frames: number, rate: Rate) {
  let nominal = Math.abs(checkedFrames(frames));
  const base = rate.nominal;
  if (rate.drop) {
    const droppedPerTen = rate.drop * 9;
    const perTen = base * 600 - droppedPerTen;
    const perMinute = base * 60 - rate.drop;
    const fullBlocks = Math.floor(nominal / perTen);
    const tail = nominal % perTen;
    const skippedInTail = Math.max(0, Math.floor((tail - rate.drop) / perMinute));
    nominal += droppedPerTen * fullBlocks + rate.drop * skippedInTail;
  }
  const hours = Math.floor(nominal / (base * 3600));
  const minutes = Math.floor(nominal / (base * 60)) % 60;
  const seconds = Math.floor(nominal / base) % 60;
  const framesInSecond = nominal % base;
  return `${frames < 0 ? "-" : ""}${pad(hours)}:${pad(minutes)}:${pad(seconds)}${rate.drop ? ";" : ":"}${pad(framesInSecond)}`;
}
