"use client";

import { useId, useState } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { Button, CopyButton, Select } from "@/components/ui";
import { ACTION_CHOICES, auditTheme, PRIMITIVES, START_TOKENS, THEMES, tokensToCss, type PrimitiveName, type ThemeName } from "../tokens";
import { LabFrame } from "./LabFrame";

export function TokenLab() {
  const [theme, setTheme] = useState<ThemeName>("light");
  const [choices, setChoices] = useState(START_TOKENS);
  const actionId = useId();
  const textId = useId();
  const choice = choices[theme];
  const rows = auditTheme(theme, choice);
  const both = (["light", "dark"] as const).every((name) => auditTheme(name, choices[name]).every((row) => row.passed));
  const set = (patch: Partial<typeof choice>) => setChoices((current) => ({ ...current, [theme]: { ...current[theme], ...patch } }));
  const css = tokensToCss(choices);

  return (
    <LabFrame kind="Challenge" title="Fix a button in two themes" intro="The button uses two roles: `action` and `on-action`. At the start both themes fail a contrast check. Point the roles at other colours until every check passes in both themes." limit="It checks three colour pairs only. A real button also needs hover, focus, disabled and error states, and a check in forced colours mode.">
      <div role="group" aria-label="Theme" className="flex gap-2">
        {(["light", "dark"] as const).map((name) => <Button key={name} size="sm" variant={theme === name ? "soft" : "outline"} aria-pressed={theme === name} onClick={() => setTheme(name)}>{name === "light" ? "Light theme" : "Dark theme"}</Button>)}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><label htmlFor={actionId} className="text-sm font-bold text-[var(--color-text-primary)]">action (button colour)</label><Select id={actionId} value={choice.action} onChange={(event) => set({ action: event.target.value as PrimitiveName })} className="mt-2">{ACTION_CHOICES.map((name) => <option key={name} value={name}>{name}</option>)}</Select></div>
        <div><label htmlFor={textId} className="text-sm font-bold text-[var(--color-text-primary)]">on-action (button text)</label><Select id={textId} value={choice.onAction} onChange={(event) => set({ onAction: event.target.value as PrimitiveName })} className="mt-2"><option value="white">white</option><option value="grey-900">grey-900</option></Select></div>
      </div>
      <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] p-6" style={{ background: PRIMITIVES[THEMES[theme].surface], color: PRIMITIVES[THEMES[theme].text] }}>
        <p className="text-base">Your place is saved for one hour.</p>
        <span className="mt-4 inline-block rounded-lg px-5 py-3 text-base font-semibold" style={{ background: PRIMITIVES[choice.action], color: PRIMITIVES[choice.onAction] }}>Confirm booking</span>
      </div>
      <ul className="mt-4 space-y-2">
        {rows.map((row) => <li key={row.label} className="flex items-start gap-2 text-sm leading-6 text-[var(--color-text-secondary)]">{row.passed ? <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[var(--color-success-text)]" aria-hidden /> : <CircleAlert className="mt-1 h-4 w-4 shrink-0 text-[var(--color-danger-text)]" aria-hidden />}<span><strong className="text-[var(--color-text-primary)]">{row.passed ? "Passes" : "Fails"}:</strong> {row.label} is {(Math.floor(row.ratio * 100) / 100).toFixed(2)} to 1. It needs {row.needed} to 1.</span></li>)}
      </ul>
      <p role="status" className="mt-3 text-sm font-bold text-[var(--color-text-primary)]">{both ? "Both themes pass. The button itself never changed, only what its roles point to." : `${rows.filter((row) => row.passed).length} of ${rows.length} checks pass in the ${theme} theme. Check both themes.`}</p>
      <details className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3">
        <summary className="min-h-6 cursor-pointer text-sm font-bold text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)]">Show these tokens as CSS</summary>
        <div className="mt-3"><CopyButton text={css} size="sm" variant="secondary" aria-label="Copy the tokens as CSS">Copy</CopyButton></div>
        <pre tabIndex={0} role="region" aria-label="Tokens as CSS" className="mt-3 overflow-x-auto text-sm leading-6 text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)] focus-visible:outline-none"><code>{css}</code></pre>
      </details>
    </LabFrame>
  );
}
