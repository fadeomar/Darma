"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, CopyButton, Select, Textarea } from "@/components/ui";
import { controlFocus } from "../_shared/controlFocus";
import { LongTextarea } from "../_shared/LongTextarea";
import { fromMorse, MAX_LENGTH, morse, toMorse } from "./morse";
import { playMorse } from "./playMorse";

type Direction = "encode" | "decode";

export default function MorseCodeTranslator() {
  const [direction, setDirection] = useState<Direction>("encode");
  const [input, setInput] = useState("");
  const [speed, setSpeed] = useState(15);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const stop = useRef<(() => void) | null>(null);
  const encoding = direction === "encode";
  const result = useMemo(() => encoding ? toMorse(input) : fromMorse(input), [encoding, input]);
  const code = encoding ? result.text : input;

  useEffect(() => () => stop.current?.(), []);

  function halt() {
    stop.current?.();
    stop.current = null;
    setError("");
  }

  function play() {
    halt();
    try {
      stop.current = playMorse(code, speed, () => { stop.current = null; setPlaying(false); });
      setPlaying(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "This browser could not play the sound.");
    }
  }

  function change(next: string, way = direction) {
    halt();
    setInput(next);
    setDirection(way);
  }

  return (
    <Card className="grid min-w-0 gap-5">
      <label className="grid max-w-xs gap-1 text-sm font-semibold">Direction
        <Select className={controlFocus} value={direction} onChange={(event) => change(result.skipped.length ? "" : result.text, event.target.value as Direction)}>
          <option value="encode">Text to Morse code</option><option value="decode">Morse code to text</option>
        </Select>
      </label>
      <label className="grid min-w-0 gap-1 text-sm font-semibold">{encoding ? "Text" : "Morse code"}
        <LongTextarea className={`${encoding ? "" : "font-mono text-lg"} ${controlFocus}`} rows={4} dir="ltr" autoComplete="off" spellCheck={encoding} maxLength={MAX_LENGTH} value={input} aria-describedby="morse-help" onText={(text) => change(text)} />
      </label>
      <p id="morse-help" className="text-sm text-[var(--color-text-secondary)]">{encoding ? "Use English letters, numbers and common punctuation." : "Use . and - for dots and dashes. Put a space between letters and a / between words."}</p>
      <div className="flex flex-wrap gap-2">
        <Button className={controlFocus} variant="secondary" onClick={() => change(encoding ? "Hello from Darma" : "-.. .- .-. -- .-")}>Try an example</Button>
        <Button className={controlFocus} variant="ghost" onClick={() => { change("", "encode"); setSpeed(15); }}>Reset</Button>
      </div>
      <p role="status" className={result.skipped.length ? "break-words text-sm text-[var(--color-danger-text)]" : "sr-only"}>
        {result.skipped.length ? encoding
          ? `Left out because there is no Morse code for: ${result.skipped.slice(0, 20).join(" ")}`
          : `Not recognized, shown as \ufffd: ${result.skipped.slice(0, 20).join("  ")}` : ""}
      </p>
      <label className="grid min-w-0 gap-1 text-sm font-semibold">{encoding ? "Morse code result" : "Text result"}
        <Textarea className={`text-lg ${controlFocus}`} variant="output" rows={4} dir="ltr" readOnly value={result.text} />
      </label>
      <div className="flex flex-wrap items-end gap-2">
        <CopyButton className={controlFocus} text={result.text} disabled={!result.text}>Copy result</CopyButton>
        <Button className={controlFocus} variant="secondary" disabled={!playing && !/[.\-·•–—]/.test(code)} onClick={playing ? halt : play}>{playing ? "Stop sound" : "Play sound"}</Button>
        <label className="grid gap-1 text-sm font-semibold">Speed
          <Select className={controlFocus} value={speed} onChange={(event) => { halt(); setSpeed(Number(event.target.value)); }}>
            {[5, 10, 15, 20, 25].map((value) => <option key={value} value={value}>{value} words a minute</option>)}
          </Select>
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-[var(--color-danger-text)]">{error}</p>}
      <details>
        <summary className={`cursor-pointer py-1 text-sm font-semibold ${controlFocus}`}>Morse code chart</summary>
        <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {[...morse].map(([char, symbol]) => <li key={char} className="flex justify-between gap-2 rounded border border-[var(--color-border-default)] px-3 py-1.5"><strong>{char}</strong><span className="font-mono">{symbol}</span></li>)}
        </ul>
      </details>
    </Card>
  );
}
