"use client";

import { ArrowLeftRight, Info, Ruler, Scale, Weight, type LucideIcon } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { CATEGORY_LABEL, formatBmi, formatHeight, formatWaistRatio, formatWeight, type BmiCategory } from "./bmi";
import { BmiScale } from "./BmiScale";
import { categoryText, explainResult, explainWaist, formatRange, resultLimits, type Assessment } from "./report";
import { SOURCES } from "./sources";
import { Callout, CATEGORY_ICON, IconChip, type Tone } from "./tones";

const linkClass =
  "font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4 focus-visible:[box-shadow:var(--focus-ring)]";

function CategoryBadge({ category }: { category: BmiCategory }) {
  const Icon = CATEGORY_ICON[category];
  return (
    <span className="inline-flex items-center gap-2 rounded-[var(--radius-full)] border border-[var(--tone-solid)] bg-[var(--color-surface-raised)] py-1.5 pl-2.5 pr-3.5 text-lg font-bold leading-6 tracking-normal text-[var(--tone-text)]">
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      <span data-testid="bmi-category">{CATEGORY_LABEL[category]}</span>
    </span>
  );
}

function Measured({ assessment: { measurements: m }, example }: { assessment: Assessment; example: boolean }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--color-text-secondary)]">
      <span>{example ? "Made-up measurements:" : "Based on:"}</span>{" "}
      <span className="inline-flex items-center gap-1.5 font-semibold"><Ruler className="h-4 w-4" aria-hidden />{formatHeight(m.heightCm, m.system)}</span>{" "}
      <span className="inline-flex items-center gap-1.5 font-semibold"><Weight className="h-4 w-4" aria-hidden />{formatWeight(m.weightKg, m.system)}</span>
    </p>
  );
}

function Detail({ icon, tone, title, value, children }: { icon: LucideIcon; tone: Tone; title: string; value: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4">
      <IconChip icon={icon} tone={tone} />
      <div className="min-w-0">
        <h3 className="text-sm font-bold text-[var(--color-text-secondary)]">{title}</h3>
        <p className="mt-0.5 text-xl font-bold leading-7 tabular-nums text-[var(--color-text-primary)]">{value}</p>
        <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">{children}</p>
      </div>
    </div>
  );
}

type HeadingRef = RefObject<HTMLHeadingElement | null>;

/** For pregnancy and under 20: the explanation leads, the number is secondary. */
function NotApplicable({ assessment: a, headingRef }: { assessment: Assessment; headingRef: HeadingRef }) {
  const link = a.notApplicable === "pregnancy" ? SOURCES.cdcPregnancy : SOURCES.cdcChild;
  return (
    <div data-tone="info" className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--tone-border)] bg-[var(--tone-bg)] p-4 sm:p-5">
      <h2 ref={headingRef} tabIndex={-1} className="flex scroll-mt-28 items-start gap-3 text-xl font-bold leading-7 text-[var(--tone-text)] outline-none">
        <Info className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />
        <span data-testid="bmi-category">{categoryText(a)}</span>
      </h2>
      <p className="text-base leading-7 text-[var(--color-text-primary)]">{explainResult(a)}</p>
      <p className="text-sm">
        <a href={link.href} target="_blank" rel="noreferrer" className={linkClass}>{link.label} (opens in a new tab)</a>
      </p>
      <div className="space-y-1.5 border-t border-[var(--tone-border)] pt-4">
        <p className="text-sm text-[var(--color-text-secondary)]">
          BMI, as arithmetic only:{" "}
          <span className="text-lg font-bold tabular-nums text-[var(--color-text-primary)]">
            <span data-testid="bmi-value">{formatBmi(a.bmi)}</span> kg/m²
          </span>
        </p>
        <Measured assessment={a} example={false} />
      </div>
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
  headingRef: HeadingRef;
}) {
  const { measurements: m } = a;
  const waistNote = explainWaist(a);
  return (
    <div className="space-y-5">
      {a.category ? (
        <div data-tone={a.category} className="rounded-[var(--radius-lg)] border border-[var(--tone-border)] bg-[var(--tone-bg)] p-4 sm:p-5">
          <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-28 outline-none">
            <span className="block text-sm font-bold text-[var(--tone-text)]">{example ? "Example BMI" : "Your BMI"}{" "}</span>
            <span className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <span className="flex items-baseline gap-1.5">
                <span className="text-6xl font-black leading-none tracking-tight tabular-nums text-[var(--color-text-primary)]" data-testid="bmi-value">
                  {formatBmi(a.bmi)}
                </span>{" "}
                <span className="text-base font-semibold text-[var(--color-text-secondary)]">kg/m²</span>
              </span>{" "}
              <CategoryBadge category={a.category} />
            </span>
          </h2>
          <p className="mt-4 text-base leading-7 text-[var(--color-text-primary)]">{explainResult(a)}</p>
          <div className="mt-3 border-t border-[var(--tone-border)] pt-3"><Measured assessment={a} example={example} /></div>
        </div>
      ) : (
        <NotApplicable assessment={a} headingRef={headingRef} />
      )}

      {a.category ? <BmiScale bmi={a.bmi} category={a.category} /> : null}

      {a.notes.length || (waistNote && a.waistRatio === null) ? (
        <Callout icon={Info} tone="info">
          {[...(a.waistRatio === null && waistNote ? [waistNote] : []), ...a.notes].map((note) => <p key={note}>{note}</p>)}
        </Callout>
      ) : null}

      {a.range || a.waistRatio !== null ? (
        <div className="grid gap-3">
          {a.range ? (
            <Detail icon={Scale} tone="normal" title="Reference weight range" value={formatRange(a.range, m.system)}>
              {`Adult weights with a BMI from 18.5 to below 25 at ${formatHeight(m.heightCm, m.system)}. This is a reference, not a personal target.`}
            </Detail>
          ) : null}
          {a.waistRatio !== null ? (
            <Detail icon={Ruler} tone="info" title="Waist-to-height ratio" value={formatWaistRatio(a.waistRatio)}>{waistNote}</Detail>
          ) : null}
          {a.otherWeight && m.otherWeightKg !== null ? (
            <Detail
              icon={ArrowLeftRight}
              tone="info"
              title={`BMI at ${formatWeight(m.otherWeightKg, m.system)}, for comparison`}
              value={`${formatBmi(a.otherWeight.bmi)}, ${categoryText({ ...a, category: a.otherWeight.category })}`}
            >
              This is only a calculation. It is not a recommended weight.
            </Detail>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-subtle)] px-4 py-3 text-sm leading-6 text-[var(--color-text-secondary)]">
        <h3 className="font-bold text-[var(--color-text-primary)]">Keep in mind</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {resultLimits(a).map((limit) => <li key={limit}>{limit}</li>)}
        </ul>
        <p className="mt-2"><a href="#bmi-limits" className={linkClass}>When BMI may not suit you</a></p>
      </div>
    </div>
  );
}
