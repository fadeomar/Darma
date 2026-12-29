"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Card, CopyButton } from "@/components/ui";
import { controlFocus } from "../_shared/controlFocus";
import { LongTextarea } from "../_shared/LongTextarea";
import { CATEGORY_NAMES, codePointRows, countFlags, countText, FLAG_KINDS, FLAG_LABELS, inspect, stripInvisibles } from "./inspect";
import { loadNames, type UnicodeNames } from "./names";

const MAX_CHARACTERS = 5000;
const STEP = 100;
// A Cyrillic "а" in "pаypal", a zero width space and a combined accent.
const sample = "p\u0430ypal\u200b cafe\u0301 مرحبا 👩‍💻";

export default function UnicodeInspector() {
  const [text, setText] = useState("");
  const [limit, setLimit] = useState(STEP);
  const [names, setNames] = useState<UnicodeNames>();
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const marks = useMemo(() => inspect(text), [text]);
  const counts = useMemo(() => countText(text), [text]);
  const flags = useMemo(() => countFlags(marks), [marks]);
  const rows = useMemo(() => codePointRows(text, 0, text.length, marks, limit), [text, marks, limit]);
  const found = FLAG_KINDS.filter((kind) => flags[kind] > 0);
  const hidden = flags.invisible + flags.bidi;
  const wanted = text.length > 0;

  useEffect(() => {
    if (!wanted || names) return;
    let active = true;
    void loadNames().then((loaded) => {
      if (!active) return;
      setNames(loaded);
      setFailed(!loaded);
    });
    return () => { active = false; };
  }, [wanted, names]);

  function change(value: string) {
    setText(value);
    setLimit(STEP);
    setStatus("");
  }

  return (
    <Card className="grid min-w-0 gap-5">
      <label className="grid min-w-0 gap-1 text-sm font-semibold">Text to inspect
        <LongTextarea className={`text-lg [unicode-bidi:plaintext] ${controlFocus}`} rows={4} dir="auto" autoComplete="off" spellCheck={false} maxLength={MAX_CHARACTERS} value={text} placeholder="Paste text here" onText={change} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button className={controlFocus} variant="secondary" onClick={() => change(sample)}>Try an example</Button>
        <Button className={controlFocus} variant="ghost" onClick={() => change("")}>Clear</Button>
      </div>
      <p role="status" className={status ? "text-sm" : "sr-only"}>{status}</p>
      {wanted ? <>
        <section aria-labelledby="unicode-findings" className="grid min-w-0 gap-3">
          <h2 id="unicode-findings" className="text-lg font-bold">What to check</h2>
          {found.length ? <ul className="list-disc space-y-1 pl-5">{found.map((kind) => <li key={kind}>{FLAG_LABELS[kind]}: <strong>{flags[kind]}</strong></li>)}</ul> : <p>Nothing unusual found.</p>}
          {flags.bidi > 0 && <p className="text-sm text-[var(--color-text-secondary)]">Direction controls can be correct in Arabic, Hebrew, Persian and mixed text. Check before you remove them.</p>}
          {hidden > 0 && <div className="flex flex-wrap gap-2">
            <Button className={controlFocus} variant="secondary" onClick={() => { change(stripInvisibles(text)); setStatus(`${hidden} hidden or direction ${hidden === 1 ? "character" : "characters"} removed.`); }}>Remove hidden characters</Button>
          </div>}
          <div><CopyButton className={controlFocus} variant="secondary" text={text}>Copy text</CopyButton></div>
        </section>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["Visible characters", counts.graphemes], ["Code points", counts.codePoints], ["UTF-8 bytes", counts.utf8], ["JavaScript length", counts.utf16]].map(([label, value]) => (
            <div key={label} className="rounded border border-[var(--color-border-default)] p-3"><dt className="text-sm text-[var(--color-text-secondary)]">{label}</dt><dd className="text-xl font-bold">{value.toLocaleString("en-US")}</dd></div>
          ))}
        </dl>
        <section aria-labelledby="unicode-list" className="grid min-w-0 gap-3">
          <h2 id="unicode-list" className="text-lg font-bold">Code points</h2>
          {failed && <p className="text-sm">Some character names could not be loaded. Check your connection, then paste the text again.</p>}
          <ol className="grid min-w-0 gap-2 md:grid-cols-2">
            {rows.map((row, index) => {
              const code = row.char.codePointAt(0)!;
              const block = names?.block(code);
              return (
                <li key={index} className={`grid min-w-0 grid-cols-[3rem_minmax(0,1fr)] gap-3 rounded border p-3 ${row.kind ? "border-[var(--color-warning)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]" : "border-[var(--color-border-default)]"}`}>
                  <span aria-hidden className="text-center text-2xl"><bdi>{row.shown}</bdi></span>
                  <div className="min-w-0 text-sm">
                    <p className="font-mono font-bold">{row.code}</p>
                    <p className="break-words">{names?.name(code) ?? row.name ?? CATEGORY_NAMES[row.category]}</p>
                    <p className="break-words">{CATEGORY_NAMES[row.category]}{block ? ` · ${block}` : ""}</p>
                    {row.kind && <p className="font-bold">{FLAG_LABELS[row.kind]}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          {rows.length < counts.codePoints && <div className="grid gap-2"><p className="text-sm">Showing {rows.length} of {counts.codePoints.toLocaleString("en-US")}.</p><div><Button className={controlFocus} variant="secondary" onClick={() => { const next = limit + 500; setLimit(next); setStatus(`Showing ${Math.min(next, counts.codePoints)} code points.`); }}>Show more</Button></div></div>}
        </section>
      </> : <p className="text-sm text-[var(--color-text-secondary)]">Your results will appear here. The text stays on this device.</p>}
    </Card>
  );
}
