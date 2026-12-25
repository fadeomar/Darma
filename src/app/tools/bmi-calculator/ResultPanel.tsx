"use client";

import type { RefObject } from "react";
import { formatBmi, formatHeight, formatWaistRatio, formatWeight } from "./bmi";
import { BmiScale } from "./BmiScale";
import { BMI_DISCLAIMER, categoryText, explainResult, explainWaist, formatRange, type Assessment } from "./report";
import { SOURCES } from "./sources";

const linkClass =
  "font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4 focus-visible:[box-shadow:var(--focus-ring)]";

function Detail({ title, value, children }: { title: string; value: string; children: string }) {
  return (
    <div className="border-t border-[var(--color-border-subtle)] pt-4">
      <h3 className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm font-bold text-[var(--color-text-primary)]">
        {title}
        <span className="text-base tabular-nums">{value}</span>
      </h3>
      <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">{children}</p>
    </div>
  );
}

export function ResultPanel({
  assessment: a,
  example,
  headingRef,
}: {
  assessment: Assessment;
  example: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const { measurements: m } = a;
  const link = a.notApplicable === "pregnancy" ? SOURCES.cdcPregnancy : SOURCES.cdcChild;
  return (
    <div className="space-y-4">
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-28 outline-none">
          <span className="block text-sm font-bold text-[var(--color-text-secondary)]">
            {example ? "Example BMI" : "Your BMI"}{" "}
          </span>
          <span className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-6xl font-black leading-none tracking-tight tabular-nums text-[var(--color-text-primary)]" data-testid="bmi-value">
              {formatBmi(a.bmi)}
            </span>{" "}
            <span className="text-xl font-bold text-[var(--color-text-primary)]" data-testid="bmi-category">
              {categoryText(a)}
            </span>
          </span>
        </h2>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          {example ? "Made-up measurements: " : "For "}
          {formatHeight(m.heightCm, m.system)} and {formatWeight(m.weightKg, m.system)}
        </p>
      </div>

      <p className="text-base leading-7 text-[var(--color-text-primary)]">{explainResult(a)}</p>
      {a.notApplicable ? (
        <p className="text-sm">
          <a href={link.href} target="_blank" rel="noreferrer" className={linkClass}>
            {link.label} (opens in a new tab)
          </a>
        </p>
      ) : null}
      {a.notes.map((note) => (
        <p key={note} className="rounded-[var(--radius-md)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] px-4 py-3 text-sm leading-6 text-[var(--color-text-primary)]">
          {note}
        </p>
      ))}

      {a.category ? <BmiScale bmi={a.bmi} category={a.category} /> : null}

      {a.range ? (
        <Detail title="Reference weight range" value={formatRange(a.range, m.system)}>
          {`Adult weights with a BMI from 18.5 to below 25 at ${formatHeight(m.heightCm, m.system)}. This is a reference, not a personal target.`}
        </Detail>
      ) : null}
      {a.waistRatio !== null ? (
        <Detail title="Waist-to-height ratio" value={formatWaistRatio(a.waistRatio)}>{explainWaist(a)}</Detail>
      ) : null}
      {a.otherWeight && m.otherWeightKg !== null ? (
        <Detail
          title={`BMI at ${formatWeight(m.otherWeightKg, m.system)}`}
          value={`${formatBmi(a.otherWeight.bmi)}, ${categoryText({ ...a, category: a.otherWeight.category })}`}
        >
          A calculation for comparison only. It is not a recommended weight.
        </Detail>
      ) : null}
      {m.otherWeightKg !== null && a.notApplicable ? (
        <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
          The other weight is not compared, because adult categories do not apply.
        </p>
      ) : null}

      <p className="border-t border-[var(--color-border-subtle)] pt-4 text-sm leading-6 text-[var(--color-text-secondary)]">
        {BMI_DISCLAIMER}{" "}
        {a.category ? (
          <>
            {m.age === null ? "This assumes you are 20 or over. " : null}
            Health risks can start at a lower BMI for people from some ethnic backgrounds.{" "}
          </>
        ) : null}
        <a href="#bmi-limits" className={linkClass}>When BMI may not fit you</a>
      </p>
    </div>
  );
}
