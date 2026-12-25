"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { WALKTHROUGHS, type Walkthrough, type WalkthroughId } from "../walkthroughs";
import { LabFrame } from "./LabFrame";

/** Every step is in the page from the start. The buttons only move the highlight. */
export function WalkthroughLab({ id }: { id: WalkthroughId }) {
  const walkthrough: Walkthrough = WALKTHROUGHS[id];
  const [scenarioId, setScenarioId] = useState(walkthrough.scenarios[0].id);
  const [current, setCurrent] = useState(0);
  const scenario = walkthrough.scenarios.find((item) => item.id === scenarioId) ?? walkthrough.scenarios[0];
  const last = scenario.steps.length - 1;
  const step = scenario.steps[current];

  return (
    <LabFrame kind="Walkthrough" title={walkthrough.title} intro={walkthrough.intro} limit={walkthrough.leavesOut}>
      <div role="group" aria-label="Choose what to follow" className="flex flex-wrap gap-2">
        {walkthrough.scenarios.map((item) => (
          <Button key={item.id} size="sm" variant={item.id === scenario.id ? "soft" : "outline"} aria-pressed={item.id === scenario.id} onClick={() => { setScenarioId(item.id); setCurrent(0); }}>{item.label}</Button>
        ))}
      </div>
      <ol className="mt-5" aria-label={`Steps: ${scenario.label}`}>
        {scenario.steps.map((item, index) => {
          const active = index === current;
          const ToneIcon = item.tone === "problem" ? TriangleAlert : item.tone === "good" ? Check : null;
          return (
            <li key={index} aria-current={active ? "step" : undefined} className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-3 pb-3 last:pb-0">
              {index < last ? <span aria-hidden className="absolute bottom-0 left-4 top-8 w-px bg-[var(--color-border-strong)]" /> : null}
              <span aria-hidden className={cn("grid h-8 w-8 place-items-center rounded-full border font-mono text-xs font-black", active ? "border-transparent bg-[var(--color-primary)] text-[var(--color-primary-text)]" : "border-[var(--color-border-strong)] bg-[var(--color-surface-base)] text-[var(--color-text-primary)]")}>{index + 1}</span>
              <div className={cn("rounded-[var(--radius-md)] border p-3", active ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]" : "border-[var(--color-border-subtle)]")}>
                <p className="text-sm font-black text-[var(--color-text-primary)]">{item.actor}</p>
                <p className="mt-1 text-sm leading-6 text-[var(--color-text-primary)]">{item.text}</p>
                {ToneIcon ? <p className={cn("mt-2 flex items-center gap-1.5 text-xs font-bold", item.tone === "problem" ? "text-[var(--color-danger-text)]" : "text-[var(--color-success-text)]")}><ToneIcon className="h-3.5 w-3.5" aria-hidden />{item.tone === "problem" ? "This is where it goes wrong" : "This is what protects you"}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {/* aria-disabled, not disabled, so keyboard focus is not lost at either end. */}
        <Button size="sm" variant="secondary" aria-disabled={current === 0} className="aria-disabled:opacity-50" onClick={() => setCurrent(Math.max(0, current - 1))} leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden />}>Back</Button>
        <Button size="sm" aria-disabled={current === last} className="aria-disabled:opacity-50" onClick={() => setCurrent(Math.min(last, current + 1))} leftIcon={<ArrowRight className="h-4 w-4" aria-hidden />}>Next step</Button>
        <p role="status" className="text-sm text-[var(--color-text-secondary)]">Step {current + 1} of {last + 1}<span className="sr-only">. {step.actor}: {step.text}</span></p>
      </div>
      <p className="mt-4 text-sm font-semibold leading-6 text-[var(--color-text-primary)]">Result: {scenario.outcome}</p>
    </LabFrame>
  );
}
