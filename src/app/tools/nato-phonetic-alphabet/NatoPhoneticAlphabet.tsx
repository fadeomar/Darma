"use client";

import { useMemo, useState } from "react";
import { Button, Card, CopyButton, Input } from "@/components/ui";
import { controlFocus } from "../_shared/controlFocus";
import { digits, letters, MAX_LENGTH, spell, spelledText } from "./alphabet";

export default function NatoPhoneticAlphabet() {
  const [text, setText] = useState("");
  const [capitals, setCapitals] = useState(false);
  const items = useMemo(() => text.trim() ? spell(text, capitals) : [], [text, capitals]);
  const unknown = [...new Set(items.filter(({ word }) => !word).map(({ char }) => char))];

  return (
    <Card className="grid min-w-0 gap-5">
      <label className="grid min-w-0 gap-1 text-sm font-semibold">Text to spell out
        <Input className={controlFocus} autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={MAX_LENGTH} value={text} placeholder="A name, postcode or booking reference" onChange={(event) => setText(event.target.value)} />
      </label>
      <label className="flex min-h-6 items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className={controlFocus} checked={capitals} onChange={(event) => setCapitals(event.target.checked)} /> Say which letters are capitals
      </label>
      <div className="flex flex-wrap gap-2">
        <Button className={controlFocus} variant="secondary" onClick={() => setText("Darma-24")}>Try an example</Button>
        <Button className={controlFocus} variant="ghost" onClick={() => { setText(""); setCapitals(false); }}>Reset</Button>
        {items.length > 0 && <CopyButton className={controlFocus} text={spelledText(items)}>Copy words</CopyButton>}
      </div>
      <p role="status" className={unknown.length ? "break-words text-sm text-[var(--color-danger-text)]" : "sr-only"}>{unknown.length ? `No code word for: ${unknown.slice(0, 20).join(" ")}. This alphabet covers English letters.` : ""}</p>
      {items.length > 0 && (
        <section aria-labelledby="nato-result" className="grid min-w-0 gap-3">
          <h2 id="nato-result" className="text-lg font-bold">Read this aloud</h2>
          <ol className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(({ char, word }, index) => (
              <li key={index} className="flex min-w-0 items-center gap-3 rounded border border-[var(--color-border-default)] px-3 py-2">
                <span className="min-w-8 text-center font-mono text-sm text-[var(--color-text-secondary)]">{char === "space" ? <span aria-hidden>␣</span> : char}</span>
                <strong className="min-w-0 break-words text-lg">{word ?? "No code word"}</strong>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section aria-labelledby="nato-chart" className="grid min-w-0 gap-3">
        <h2 id="nato-chart" className="text-lg font-bold">The full alphabet</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {[...Object.entries(letters), ...digits.map((word, digit) => [String(digit), word])].map(([char, word]) => (
            <li key={char} className="flex min-w-0 gap-2 rounded border border-[var(--color-border-default)] px-3 py-1.5 text-sm"><strong className="font-mono">{char}</strong>{word}</li>
          ))}
        </ul>
      </section>
    </Card>
  );
}
