"use client";

import { useMemo, useState } from "react";
import { Button, Card, CopyButton, Input, Select } from "@/components/ui";
import { controlFocus } from "../_shared/controlFocus";
import { baseLabel, commonBases, formatNumber, groupDigits, parseNumber } from "./bases";

const otherBases = Array.from({ length: 35 }, (_, index) => index + 2).filter((base) => !commonBases.some((entry) => entry.base === base));

function BaseOptions() {
  return <>
    <optgroup label="Common">{commonBases.map(({ base }) => <option key={base} value={base}>{baseLabel(base)}</option>)}</optgroup>
    <optgroup label="Other">{otherBases.map((base) => <option key={base} value={base}>{baseLabel(base)}</option>)}</optgroup>
  </>;
}

export default function NumberBaseConverter() {
  const [text, setText] = useState("");
  const [from, setFrom] = useState(10);
  const [extra, setExtra] = useState(36);
  const result = useMemo(() => {
    if (!text.trim()) return null;
    try {
      return { ...parseNumber(text, from), error: "" };
    } catch (failure) {
      return { value: BigInt(0), base: from, error: failure instanceof Error ? failure.message : "Enter a whole number." };
    }
  }, [text, from]);
  const valid = result && !result.error;
  const rows = [...commonBases.map(({ base }) => base as number), ...(commonBases.some(({ base }) => base === extra) ? [] : [extra])];

  return (
    <Card className="grid min-w-0 gap-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Number to convert
          <Input className={`font-mono ${controlFocus}`} dir="ltr" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={600} value={text} placeholder="255" aria-invalid={Boolean(result?.error)} aria-describedby="base-help base-error" onChange={(event) => setText(event.target.value)} />
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">It is written in
          <Select className={controlFocus} value={from} onChange={(event) => setFrom(Number(event.target.value))}><BaseOptions /></Select>
        </label>
      </div>
      <p id="base-help" className="text-sm text-[var(--color-text-secondary)]">Whole numbers only. You can use a minus sign, and separate digits with spaces or underscores. A 0x, 0b or 0o prefix is recognized.</p>
      <div className="flex flex-wrap gap-2">
        <Button className={controlFocus} variant="secondary" onClick={() => { setText("0xFF"); setFrom(16); }}>Try an example</Button>
        <Button className={controlFocus} variant="ghost" onClick={() => { setText(""); setFrom(10); setExtra(36); }}>Reset</Button>
      </div>
      <p id="base-error" role="alert" className={result?.error ? "break-words text-sm text-[var(--color-danger-text)]" : "sr-only"}>{result?.error}</p>
      {valid && result.base !== from && <p className="text-sm">Read as {baseLabel(result.base).toLowerCase()} because of its prefix.</p>}
      <section aria-labelledby="base-results" className="grid min-w-0 gap-3">
        <h2 id="base-results" className="text-lg font-bold">Results</h2>
        <label className="grid max-w-xs gap-1 text-sm font-semibold">Also show
          <Select className={controlFocus} value={extra} onChange={(event) => setExtra(Number(event.target.value))}><BaseOptions /></Select>
        </label>
        {valid ? (
          <ul className="grid min-w-0 gap-2">
            {rows.map((base) => (
              <li key={base} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded border border-[var(--color-border-default)] p-3">
                <div className="min-w-0 flex-1 basis-48">
                  <h3 className="text-sm font-semibold">{baseLabel(base)}</h3>
                  <p dir="ltr" className="break-all font-mono text-lg">{groupDigits(formatNumber(result.value, base), base)}</p>
                </div>
                <CopyButton className={controlFocus} size="sm" variant="secondary" text={formatNumber(result.value, base)} aria-label={`Copy ${baseLabel(base).toLowerCase()} result`}>Copy</CopyButton>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-[var(--color-text-secondary)]">Enter a number to see it in other bases.</p>}
      </section>
    </Card>
  );
}
