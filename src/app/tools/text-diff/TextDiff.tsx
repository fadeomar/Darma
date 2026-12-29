"use client";

import { useMemo, useState } from "react";
import { Button, Card, CopyButton } from "@/components/ui";
import { LongTextarea } from "../_shared/LongTextarea";
import { downloadTextFile } from "@/features/tools/export/downloadText";
import { controlFocus } from "../_shared/controlFocus";
import { changedRows, diffLines, diffPatch, diffStats, isCoarse, pieces, rowSpans, splitLines, type DiffLine } from "./diff";

const MAX_CHARACTERS = 200_000;
const MAX_LINES = 5000;
const MAX_ROWS = 1000;
const samples = ["Tea\nCoffee with milk\nOrange juice\nWater", "Tea\nCoffee with oat milk\nWater\nLemonade"];
const looks = {
  same: { sign: " ", label: "", row: "" },
  del: { sign: "-", label: "Removed: ", row: "bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]" },
  add: { sign: "+", label: "Added: ", row: "bg-[var(--color-success-bg)] text-[var(--color-success-text)]" },
};

export default function TextDiff() {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [diff, setDiff] = useState<DiffLine[] | null>(null);
  const [onlyChanges, setOnlyChanges] = useState(true);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const spans = useMemo(() => diff && !isCoarse(diff) ? rowSpans(diff) : [], [diff]);
  const stats = diff && diffStats(diff);
  const changed = Boolean(stats && (stats.added || stats.removed));
  const rows = useMemo(() => !diff ? [] : onlyChanges ? changedRows(diff) : diff.map((_, index) => index), [diff, onlyChanges]);

  function clear() {
    setDiff(null);
    setStatus("");
    setError("");
  }

  function compare(first: string, second: string) {
    clear();
    if (Math.max(splitLines(first).length, splitLines(second).length) > MAX_LINES) {
      setError(`Use up to ${MAX_LINES.toLocaleString("en-US")} lines in each text.`);
      return;
    }
    const next = diffLines(first, second);
    const { added, removed } = diffStats(next);
    setDiff(next);
    setStatus(added || removed ? `${removed} ${removed === 1 ? "line" : "lines"} removed and ${added} ${added === 1 ? "line" : "lines"} added.` : "The two texts are the same.");
  }

  // Results sit in their own card. Adding elements to a card that holds a long text makes Chromium restyle every line of it.
  return <>
    <Card className="grid min-w-0 gap-5">
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        {([["Original text", before, setBefore], ["Changed text", after, setAfter]] as const).map(([label, value, set]) => (
          <label key={label} className="grid min-w-0 gap-1 text-sm font-semibold">{label}
            <LongTextarea className={`[unicode-bidi:plaintext] ${controlFocus}`} variant="editor" rows={8} dir="auto" autoComplete="off" spellCheck={false} maxLength={MAX_CHARACTERS} value={value} onText={(text) => { set(text); clear(); }} />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button className={controlFocus} disabled={!before && !after} onClick={() => compare(before, after)}>Compare texts</Button>
        <Button className={controlFocus} variant="secondary" onClick={() => { setBefore(samples[0]); setAfter(samples[1]); compare(samples[0], samples[1]); }}>Try an example</Button>
        <Button className={controlFocus} variant="ghost" onClick={() => { setBefore(""); setAfter(""); clear(); }}>Clear</Button>
      </div>
    </Card>
    <div className="relative">
      <p role="alert" className={error ? "mt-5 text-sm text-[var(--color-danger-text)]" : "sr-only"}>{error}</p>
      <p role="status" className={status ? "mt-5 font-semibold" : "sr-only"}>{status}</p>
    </div>
    {diff && changed && (
      <Card className="mt-5 min-w-0">
        <section aria-labelledby="diff-result" className="grid min-w-0 gap-3">
          <h2 id="diff-result" className="text-lg font-bold">Differences</h2>
          {isCoarse(diff) && <p className="text-sm">There are too many changes to match line by line, so the changed part is shown as removed and then added.</p>}
          <label className="flex min-h-6 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className={controlFocus} checked={onlyChanges} onChange={(event) => setOnlyChanges(event.target.checked)} /> Show only changes and the lines around them
          </label>
          <div className="overflow-hidden rounded border border-[var(--color-border-default)]">
            <table className="w-full table-fixed border-collapse font-mono text-sm">
              <caption className="sr-only">Lines that were removed, added or kept</caption>
              <thead><tr className="border-b border-[var(--color-border-default)] text-left">
                <th scope="col" className="w-10 px-1 py-1.5 sm:w-14 sm:px-2">Old</th><th scope="col" className="w-10 px-1 py-1.5 sm:w-14 sm:px-2">New</th><th scope="col" className="px-2 py-1.5">Text</th>
              </tr></thead>
              <tbody>
                {rows.slice(0, MAX_ROWS).map((index, position, shown) => {
                  const line = diff[index];
                  const look = looks[line.type];
                  const Mark = line.type === "del" ? "del" : "ins";
                  const gap = position > 0 && shown[position - 1] !== index - 1;
                  return (
                    <tr key={index} className={`align-top ${look.row} ${gap ? "border-t-2 border-dashed border-[var(--color-border-strong)]" : ""}`}>
                      <td className="px-1 py-0.5 sm:px-2">{line.type === "add" ? "" : line.oldLine}</td>
                      <td className="px-1 py-0.5 sm:px-2">{line.type === "del" ? "" : line.newLine}</td>
                      <td className="px-2 py-0.5">
                        <div className="grid grid-cols-[1.25rem_minmax(0,1fr)]">
                          <span aria-hidden>{look.sign}</span>
                          <span dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                            <span className="sr-only">{look.label}</span>
                            {line.type === "same" || !spans[index]?.length ? line.text || " " : pieces(line.text, spans[index]).map((piece, i) => piece.on ? <Mark key={i} className="font-bold underline decoration-2 underline-offset-2">{piece.text}</Mark> : piece.text)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {rows.length > MAX_ROWS && <p className="text-sm">Showing the first {MAX_ROWS.toLocaleString("en-US")} rows. Download the differences to see them all.</p>}
          <div className="flex flex-wrap gap-2">
            <CopyButton className={controlFocus} getText={() => diffPatch(diff)}>Copy differences</CopyButton>
            <Button className={controlFocus} variant="secondary" onClick={() => downloadTextFile({ content: diffPatch(diff), filename: "text-differences.txt" })}>Download differences</Button>
          </div>
        </section>
      </Card>
    )}
  </>;
}
