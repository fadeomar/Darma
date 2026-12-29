// Cue timestamps and timing transformations adapted from Delphi Tools (0BSD).
export type Format = "srt" | "vtt";
export type Cue = { start: number; end: number; text: string; identifier?: string; settings?: string };
export const MAX_SUBTITLE_LENGTH = 500_000;
const MAX_TIMESTAMP = 1_000_000 * 3_600_000 - 1;

function parseTimestamp(value: string, format: Format) {
  const match = /^(?:(\d{1,6}):)?(\d{2}):(\d{2})([.,])(\d{3})$/.exec(value);
  if (!match) return null;
  const [, hours, minutes, seconds, separator, ms] = match;
  if (Number(minutes) > 59 || Number(seconds) > 59) return null;
  if (format === "srt" ? !hours || separator !== "," : separator !== ".") return null;
  return Number(hours ?? 0) * 3_600_000 + Number(minutes) * 60_000 + Number(seconds) * 1000 + Number(ms);
}

function formatTimestamp(ms: number, separator: string) {
  const pad = (value: number, width = 2) => String(value).padStart(width, "0");
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor(ms / 60_000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}${separator}${pad(ms % 1000, 3)}`;
}

export function parseSubtitles(text: string): { format: Format; cues: Cue[]; omittedBlocks: number } {
  if (text.length > MAX_SUBTITLE_LENGTH) throw new Error("Use up to 500,000 characters.");
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, "");
  if (!normalized.trim()) throw new Error("Paste subtitles or choose a subtitle file.");
  const blocks = normalized.split(/\n(?:[ \t]*\n)+/);
  const format = /^WEBVTT(?:[ \t].*)?(?:\n|$)/.test(blocks[0]) ? "vtt" : "srt";
  let omittedBlocks = 0;
  if (format === "vtt") {
    const header = blocks.shift()!;
    if (header.includes("-->")) throw new Error("Add a blank line between the WEBVTT header and the first cue.");
    if (header !== "WEBVTT") omittedBlocks++;
  }

  const cues: Cue[] = [];
  for (const [index, block] of blocks.entries()) {
    if (format === "vtt" && /^(?:NOTE(?:[ \t].*)?|STYLE|REGION)(?:\n|$)/.test(block)) {
      omittedBlocks++;
      continue;
    }
    const lines = block.split("\n");
    const hasIdentifier = !lines[0].includes("-->");
    const identifier = hasIdentifier ? lines.shift()?.trim() : undefined;
    const timing = lines.shift()?.trim() ?? "";
    const match = /^(\S+)[ \t]+-->[ \t]+(\S+)(?:[ \t]+(.*))?$/.exec(timing);
    if (!match || (format === "srt" && ((identifier && !/^\d+$/.test(identifier)) || match[3]))) {
      throw new Error(`Block ${index + 1} has an invalid timestamp line.`);
    }
    const start = parseTimestamp(match[1], format);
    const end = parseTimestamp(match[2], format);
    if (start === null || end === null || end <= start) {
      throw new Error(`Block ${index + 1} has an invalid timestamp or an end time that does not follow its start.`);
    }
    const body = lines.join("\n");
    if (!body.trim()) throw new Error(`Block ${index + 1} is missing subtitle text.`);
    cues.push({ start, end, text: body, ...(format === "vtt" ? { identifier, settings: match[3] } : {}) });
    if (cues.length > 5000) throw new Error("Use a file with 5,000 cues or fewer.");
  }
  if (!cues.length) throw new Error("The file does not contain any subtitle cues.");
  return { format, cues, omittedBlocks };
}

export function retime(cues: Cue[], offsetMs: number, scale: number) {
  if (!Number.isFinite(offsetMs) || Math.abs(offsetMs) > 86_400_000) {
    throw new Error("Enter an offset between −86,400 and 86,400 seconds.");
  }
  if (!Number.isFinite(scale) || scale < 0.01 || scale > 100) {
    throw new Error("Enter a timing scale between 0.01 and 100.");
  }
  let clipped = 0;
  let dropped = 0;
  const result: Cue[] = [];
  for (const cue of cues) {
    const start = Math.round(cue.start * scale + offsetMs);
    const end = Math.round(cue.end * scale + offsetMs);
    if (end > MAX_TIMESTAMP) throw new Error("The scale or offset makes a subtitle timestamp too large.");
    if (end <= Math.max(0, start)) {
      dropped++;
      continue;
    }
    if (start < 0) clipped++;
    result.push({ ...cue, start: Math.max(0, start), end });
  }
  if (!result.length) throw new Error("The timing settings leave no cues with a positive duration.");
  return { cues: result, clipped, dropped };
}

// SRT players commonly support only these tags, so they are the only ones carried across.
const sharedTag = /^<\/?[biu]>$/i;

function vttTextToSrt(text: string) {
  return text
    .replace(/<v(?:\.[^\s>]*)?[ \t]+([^>]+)>/g, (_tag, speaker: string) => `${speaker.trim()}: `)
    .replace(/<([biu])\.[^>]*>/g, "<$1>")
    .replace(/<\/?(?:v|c|lang|ruby|rt)(?:[. \t][^>]*)?>|<[\d:.]+>/g, "")
    .replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g, (_entity, name: string) => ({ amp: "&", lt: "<", gt: ">", nbsp: "\u00a0", lrm: "\u200e", rlm: "\u200f" })[name] ?? "");
}

function srtTextToVtt(text: string) {
  return text
    .replace(/<\/?font(?:\s[^>]*)?>|\{\\an?\d+\}/gi, "")
    .replace(/&/g, "&amp;")
    .replace(/<\/?[a-z]+>|</gi, (part) => sharedTag.test(part) ? part.toLowerCase() : part.replace("<", "&lt;"))
    .replace(/-->/g, "--&gt;");
}

export function writeSubtitles(cues: Cue[], format: Format, source: Format = format) {
  const convert = source === format ? (text: string) => text : format === "srt" ? vttTextToSrt : srtTextToVtt;
  const separator = format === "srt" ? "," : ".";
  const blocks = cues.map((cue, index) => {
    const identifier = format === "srt" ? String(index + 1) : cue.identifier;
    const settings = format === "vtt" && cue.settings ? ` ${cue.settings}` : "";
    const line = `${formatTimestamp(cue.start, separator)} --> ${formatTimestamp(cue.end, separator)}${settings}`;
    return [identifier, line, convert(cue.text)].filter((part) => part !== undefined).join("\n");
  });
  return (format === "vtt" ? "WEBVTT\n\n" : "") + blocks.join("\n\n") + "\n";
}
