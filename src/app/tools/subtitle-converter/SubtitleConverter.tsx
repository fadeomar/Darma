"use client";

import { useMemo, useRef, useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import { LongTextarea } from "../_shared/LongTextarea";
import { downloadTextFile } from "@/features/tools/export/downloadText";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { MAX_SUBTITLE_LENGTH, parseSubtitles, retime, writeSubtitles, type Format } from "./subtitles";

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";
const example = "1\n00:00:00,500 --> 00:00:02,000\nHello from Darma.\nمرحبًا من دارما.\n\n2\n00:00:02,250 --> 00:00:04,000\nNow try an offset.\n";

/** Redrawing every cue after each timing change is slow for a whole film. */
const PREVIEW_CUES = 200;

export default function SubtitleConverter() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [filename, setFilename] = useState("");
  const [output, setOutput] = useState<Format>("vtt");
  const [offset, setOffset] = useState("0");
  const [scale, setScale] = useState("1");
  const [fileError, setFileError] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const conversion = useMemo(() => {
    if (!text.trim()) return null;
    try {
      const parsed = parseSubtitles(text);
      const shifted = retime(parsed.cues, Number(offset) * 1000, scale.trim() ? Number(scale) : 1);
      return {
        type: "success" as const,
        source: parsed.format,
        text: writeSubtitles(shifted.cues, output, parsed.format),
        preview: writeSubtitles(shifted.cues.slice(0, PREVIEW_CUES), output, parsed.format),
        shown: shifted.cues.length,
        clipped: shifted.clipped,
        dropped: shifted.dropped,
        omittedBlocks: parsed.omittedBlocks,
        lostSettings: output === "srt" && parsed.cues.some((cue) => cue.settings || cue.identifier),
      };
    } catch (error) {
      return { type: "error" as const, message: error instanceof Error ? error.message : "Could not convert these subtitles." };
    }
  }, [text, offset, scale, output]);

  async function load(file: File) {
    setLoading(true);
    setFileError("");
    setStatus("");
    try {
      if (!/\.(srt|vtt)$/i.test(file.name)) throw new Error("Choose an SRT or VTT file.");
      if (file.size > 2_000_000) throw new Error("Choose a file smaller than 2 MB.");
      let source: string;
      try {
        source = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      } catch {
        throw new Error("Save this subtitle file as UTF-8 and try again.");
      }
      if (source.length > MAX_SUBTITLE_LENGTH) throw new Error("Use up to 500,000 characters.");
      setText(source);
      setFilename(file.name);
      setOutput(/^\s*WEBVTT(?:\s|$)/.test(source) ? "srt" : "vtt");
      setStatus("Subtitle file opened.");
    } catch (error) {
      setFileError(error instanceof Error ? error.message : "Could not open this file.");
    } finally {
      setLoading(false);
    }
  }

  function setSource(source: string) {
    setText(source);
    setStatus("");
    setFileError("");
  }

  const converted = conversion?.type === "success" ? conversion : null;

  // Results sit in their own card. Adding elements to a card that holds a long text makes Chromium restyle every line of it.
  return <>
    <Card className="grid min-w-0 gap-5">
      <fieldset disabled={loading} className="grid min-w-0 gap-3">
        <legend className="mb-2 text-base font-bold">Subtitle input</legend>
        <input ref={fileInput} type="file" accept=".srt,.vtt" hidden onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void load(file);
        }} />
        <div className="flex flex-wrap gap-2">
          <Button className={focus} onClick={() => fileInput.current?.click()}>Open subtitle file</Button>
          <Button variant="secondary" className={focus} onClick={() => {
            setSource(example); setFilename(""); setOutput("vtt"); setOffset("0"); setScale("1");
          }}>Try an example</Button>
          <Button variant="ghost" className={focus} onClick={() => {
            setSource(""); setFilename(""); setOutput("vtt"); setOffset("0"); setScale("1");
          }}>Reset</Button>
        </div>
        <p role="alert" className={fileError ? "text-sm text-[var(--color-danger-text)]" : "sr-only"}>{fileError}</p>
        <p className={filename ? "break-all text-sm text-[var(--color-text-secondary)]" : "sr-only"}>{filename}</p>
        <label className="grid gap-1.5 text-sm font-semibold">
          Paste or edit subtitles
          <LongTextarea rows={7} variant="editor" dir="auto" className={`[unicode-bidi:plaintext] ${focus}`}
            value={text} maxLength={MAX_SUBTITLE_LENGTH} placeholder="Paste SRT or WebVTT here."
            onText={setSource} />
        </label>
      </fieldset>
    </Card>
    <Card className="mt-5 grid min-w-0 gap-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1.5 text-sm font-semibold">
          Convert to
          <Select className={focus} value={output} onChange={(event) => { setOutput(event.currentTarget.value as Format); setStatus(""); }}>
            <option value="srt">SRT</option><option value="vtt">WebVTT</option>
          </Select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Timing offset (seconds)
          <Input className={focus} type="number" min={-86400} max={86400} step={0.001} value={offset}
            onChange={(event) => { setOffset(event.currentTarget.value); setStatus(""); }} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Timing scale
          <Input className={focus} type="number" min={0.01} max={100} step="any" value={scale}
            onChange={(event) => { setScale(event.currentTarget.value); setStatus(""); }} />
        </label>
      </div>
      <p className="text-sm text-[var(--color-text-secondary)]">Scaling comes first. Use an offset of −2 to make subtitles appear two seconds earlier.</p>
      <p role="alert" className={conversion?.type === "error" ? "text-sm text-[var(--color-danger-text)]" : "sr-only"}>{conversion?.type === "error" ? conversion.message : ""}</p>
      {converted ? (
        <section aria-label="Converted subtitles" className="grid gap-3">
          <p className="text-sm text-[var(--color-text-secondary)]">
            {converted.shown} {converted.shown === 1 ? "cue" : "cues"} · {converted.source.toUpperCase()} to {output.toUpperCase()}
          </p>
          <p className={converted.clipped || converted.dropped ? "text-sm text-[var(--color-text-secondary)]" : "sr-only"}>{converted.clipped || converted.dropped ? `${converted.clipped} cues clamped to zero and ${converted.dropped} cues with no remaining duration skipped.` : ""}</p>
          <p className={converted.omittedBlocks || converted.lostSettings ? "text-sm text-[var(--color-text-secondary)]" : "sr-only"}>{converted.omittedBlocks || converted.lostSettings ? "The export omits WebVTT header metadata, styles, regions and notes. SRT also omits WebVTT cue identifiers and settings." : ""}</p>
          <label className="grid gap-1.5 text-sm font-semibold">
            Output preview
            <LongTextarea rows={7} variant="output" readOnly dir="auto" className={`[unicode-bidi:plaintext] ${focus}`} value={converted.preview} />
          </label>
          <p className={converted.shown > PREVIEW_CUES ? "text-sm text-[var(--color-text-secondary)]" : "sr-only"}>{converted.shown > PREVIEW_CUES ? `The preview shows the first ${PREVIEW_CUES} cues. Download and copy include all ${converted.shown.toLocaleString("en-US")}.` : ""}</p>
          <div className="flex flex-wrap gap-2">
            <Button className={focus} disabled={loading} onClick={() => {
              const stem = filename.replace(/\.[^.]+$/, "").slice(0, 80) || "subtitles";
              downloadTextFile({ content: converted.text, filename: `${stem}.${output}`, mimeType: output === "vtt" ? "text/vtt;charset=utf-8" : "application/x-subrip;charset=utf-8" });
              setStatus("Subtitle download started.");
            }}>Download {output.toUpperCase()}</Button>
            <Button className={focus} variant="secondary" disabled={loading} onClick={async () => {
              const copied = await copyTextToClipboard(converted.text);
              setStatus(copied ? "Subtitles copied." : "Copy was blocked. Download the file instead.");
            }}>Copy subtitles</Button>
          </div>
        </section>
      ) : <p className="text-sm text-[var(--color-text-secondary)]">Valid subtitles will appear here before you export.</p>}
      <p role="status" className={loading || status ? "text-sm text-[var(--color-text-secondary)]" : "sr-only"}>{loading ? "Opening file…" : status}</p>
    </Card>
  </>;
}
