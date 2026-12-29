"use client";

import { useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { checkedFrames, formatTimecode, parseTimecode, rates } from "./timecode";

type Operation = "convert" | "add" | "subtract";
const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";

export default function TimecodeCalculator() {
  const [operation, setOperation] = useState<Operation>("convert");
  const [rateId, setRateId] = useState<string>("24");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const rate = rates.find((option) => option.id === rateId) ?? rates[1];

  let result: { frames: number; text: string; seconds: string } | undefined;
  let error = "";
  if (first.trim() && (operation === "convert" || second.trim())) {
    try {
      const a = parseTimecode(first, rate);
      const b = operation === "convert" ? 0 : parseTimecode(second, rate);
      const frames = checkedFrames(operation === "subtract" ? a - b : a + b);
      result = { frames, text: formatTimecode(frames, rate), seconds: (frames / rate.exact).toFixed(3) };
    } catch (failure) {
      error = failure instanceof Error ? failure.message : "Enter a valid timecode.";
    }
  }

  function tryExample() {
    setRateId("29.97df");
    setOperation("add");
    setFirst("00:00:59;29");
    setSecond("1");
    setCopyStatus("");
  }

  function reset() {
    setRateId("24");
    setOperation("convert");
    setFirst("");
    setSecond("");
    setCopyStatus("");
  }

  return (
    <Card className="grid min-w-0 gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">
          Operation
          <Select value={operation} className={focus} onChange={(event) => { setOperation(event.currentTarget.value as Operation); setCopyStatus(""); }}>
            <option value="convert">Convert timecode or frames</option>
            <option value="add">Add</option>
            <option value="subtract">Subtract</option>
          </Select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Frame rate
          <Select value={rateId} className={focus} onChange={(event) => { setRateId(event.currentTarget.value); setCopyStatus(""); }}>
            {rates.map((option) => <option key={option.id} value={option.id}>{option.label} fps</option>)}
          </Select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">
          {operation === "convert" ? "Timecode or frames" : "First timecode or frames"}
          <Input value={first} maxLength={22} placeholder={rate.drop ? "00:00:00;00" : "00:00:00:00"}
            dir="ltr" autoComplete="off" spellCheck={false} className={`font-mono ${focus}`}
            onChange={(event) => { setFirst(event.currentTarget.value); setCopyStatus(""); }} />
        </label>
        {operation !== "convert" && <label className="grid gap-1.5 text-sm font-semibold">
          Second timecode or frames
          <Input value={second} maxLength={22} placeholder="120" dir="ltr" autoComplete="off" spellCheck={false}
            className={`font-mono ${focus}`} onChange={(event) => { setSecond(event.currentTarget.value); setCopyStatus(""); }} />
        </label>}
      </div>
      <p className="text-sm text-[var(--color-text-secondary)]">
        Enter a whole frame count or HH:MM:SS{rate.drop ? ";" : ":"}FF. Both values use the selected rate.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" className={focus} onClick={tryExample}>Try a drop-frame example</Button>
        <Button variant="ghost" className={focus} onClick={reset}>Reset</Button>
      </div>
      {error && <p role="alert" className="text-sm text-[var(--color-danger-text)]">{error}</p>}
      <section aria-label="Result" className="grid gap-3 rounded-[var(--radius-sm)] bg-[var(--color-surface-subtle)] p-4">
        {result ? (
          <>
            <output aria-label="Result timecode" className="break-all font-mono text-2xl font-bold text-[var(--color-text-primary)]">{result.text}</output>
            <p className="text-sm text-[var(--color-text-secondary)]">{result.frames} frames · {result.seconds} seconds</p>
            <div>
              <Button variant="secondary" className={focus} onClick={async () => {
                const copied = await copyTextToClipboard(result.text);
                setCopyStatus(copied ? "Timecode copied." : "Copy was blocked. Select and copy the timecode.");
              }}>Copy timecode</Button>
            </div>
          </>
        ) : <p className="text-sm text-[var(--color-text-secondary)]">Enter your value{operation === "convert" ? "" : "s"} to see the result.</p>}
        <p role="status" className={copyStatus ? "text-sm text-[var(--color-text-secondary)]" : "sr-only"}>{copyStatus}</p>
      </section>
    </Card>
  );
}
