"use client";

import { useCallback, useId, useRef, useState } from "react";
import { CheckCircle2, Circle, Eye, Play, RotateCcw } from "lucide-react";
import { Button, Textarea } from "@/components/ui";
import { RichText } from "@/features/technologies/components/RichText";
import { FOCUS_CLASS, PRACTICES, previewDocument, runChecks, showFocusStyles, type Practice, type PracticeId } from "../practice";
import { LabFrame } from "./LabFrame";

type Result = ReturnType<typeof runChecks>;

export function PracticeLab({ id }: { id: PracticeId }) {
  const practice: Practice = PRACTICES[id];
  const [css, setCss] = useState(practice.starter);
  const [result, setResult] = useState<Result | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const editorId = useId();

  /** Only textContent is written, so the CSS cannot add markup to the preview. */
  const apply = useCallback((value: string) => {
    const doc = frame.current?.contentDocument;
    if (!doc?.head) return null;
    let style = doc.getElementById("answer");
    if (!style) { style = doc.createElement("style"); style.id = "answer"; doc.head.append(style); }
    style.textContent = value;
    return doc;
  }, []);

  function update(value: string) { setCss(value); setResult(null); apply(value); }

  function check() {
    const doc = apply(practice.focus ? showFocusStyles(css) : css);
    const view = doc?.defaultView;
    if (!doc || !view) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = practice.focus ? doc.querySelector(practice.focus) : null;
    target?.classList.add(FOCUS_CLASS);
    setResult(runChecks(practice, (selector, property) => {
      if (selector === ":source") return property === "reduced" ? String(reduced) : property === "screen-pixel" ? String(1 / (window.devicePixelRatio || 1)) : css;
      const element = doc.querySelector(selector);
      return element ? view.getComputedStyle(element).getPropertyValue(property) : "";
    }));
    target?.classList.remove(FOCUS_CLASS);
    apply(css);
  }

  const passed = result?.filter((item) => item.passed).length ?? 0;
  const done = result !== null && passed === result.length;

  return (
    <LabFrame kind="Practice" title={practice.title} intro={practice.task} limit={practice.limit}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={editorId} className="text-sm font-bold text-[var(--color-text-primary)]">Your CSS</label>
          <Textarea id={editorId} variant="editor" minRows={7} value={css} onChange={(event) => update(event.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" className="mt-2" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-[var(--color-text-primary)]">Preview</p>
          {/* No allow-scripts: nothing in the preview can run. Same-origin lets this page read its styles. */}
          <iframe ref={frame} title={`Preview: ${practice.title}`} sandbox="allow-same-origin" srcDoc={previewDocument(practice.html)} onLoad={() => apply(css)} loading="lazy" className="mt-2 h-60 w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-white" />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={check} leftIcon={<Play className="h-4 w-4" aria-hidden />}>Check my CSS</Button>
        <Button size="sm" variant="secondary" onClick={() => update(practice.starter)} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>Start again</Button>
      </div>
      <div role="status" className="mt-4">
        {result ? (
          <>
            <p className="text-sm font-bold text-[var(--color-text-primary)]">{done ? "All checks passed. Compare your CSS with the sample answer." : `${passed} of ${result.length} checks passed.`}</p>
            <ul className="mt-3 space-y-2">
              {result.map((item) => (
                <li key={item.label} className="flex items-start gap-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                  {item.passed ? <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[var(--color-success-text)]" aria-hidden /> : <Circle className="mt-1 h-4 w-4 shrink-0 text-[var(--color-warning-text)]" aria-hidden />}
                  <span><strong className="text-[var(--color-text-primary)]">{item.passed ? "Done" : "Not yet"}: {item.label}.</strong>{item.passed ? null : <> <RichText text={item.hint} /></>}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
      <details className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3">
        <summary className="flex min-h-6 cursor-pointer items-center gap-2 text-sm font-bold text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)]"><Eye className="h-4 w-4" aria-hidden />Show a sample answer</summary>
        <pre tabIndex={0} role="region" aria-label="Sample answer" className="mt-3 overflow-x-auto text-sm leading-6 text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)] focus-visible:outline-none"><code>{practice.solution}</code></pre>
      </details>
      <noscript><p className="mt-4 text-sm text-[var(--color-text-secondary)]">The checks need JavaScript. You can still read the task and the sample answer.</p></noscript>
    </LabFrame>
  );
}
