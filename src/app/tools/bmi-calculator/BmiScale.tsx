import { cn } from "@/lib/cn";
import { BMI_CATEGORIES, formatBmi, type BmiCategory } from "./bmi";
import { CATEGORY_ICON } from "./tones";

const START = 15;
const END = 40;
const position = (bmi: number) =>
  ((Math.min(END, Math.max(START, bmi)) - START) / (END - START)) * 100;

/**
 * Segments are placed by the BMI values they cover, so widths and marker share
 * one scale. The current category is also marked by a pointer, a label and
 * weight, never by colour alone. The bar is decorative for assistive
 * technology: the list below says the same thing.
 */
export function BmiScale({ bmi, category }: { bmi: number; category: BmiCategory }) {
  const outside = bmi < START ? "below" : bmi > END ? "above" : null;
  const at = position(bmi);
  return (
    <div>
      <h3 className="text-base font-bold text-[var(--color-text-primary)]">BMI scale</h3>
      <div aria-hidden className="mt-3" data-testid="bmi-scale">
        <div className="relative h-9" data-tone={category}>
          {/* Shifting by its own share of the width keeps the label inside the card at both ends. */}
          <span
            className="absolute top-0 whitespace-nowrap rounded-[var(--radius-sm)] bg-[var(--color-text-primary)] px-2 py-0.5 text-sm font-bold tabular-nums text-[var(--color-surface-base)]"
            style={{ left: `${at}%`, transform: `translateX(-${at}%)` }}
          >
            {formatBmi(bmi)}
          </span>
          <svg
            viewBox="0 0 16 10"
            className="absolute bottom-0.5 h-2.5 w-4 -translate-x-1/2 fill-[var(--color-text-primary)]"
            style={{ left: `${at}%` }}
            data-marker={at.toFixed(2)}
          >
            <path d="M0 0h16L8 10z" />
          </svg>
        </div>
        <div className="relative h-5 overflow-hidden rounded-[var(--radius-full)]">
          {BMI_CATEGORIES.map(({ id, min, max }) => (
            <span
              key={id}
              data-tone={id}
              data-segment={id}
              className="bmi-segment absolute inset-y-0 border-r-2 border-[var(--color-surface-base)] bg-[var(--tone-solid)] last:border-r-0"
              style={{ left: `${position(min)}%`, width: `${position(max) - position(min)}%` }}
            />
          ))}
          <span className="absolute inset-y-0 w-1 -translate-x-1/2 bg-[var(--color-text-primary)] outline outline-2 outline-[var(--color-surface-base)]" style={{ left: `${at}%` }} />
        </div>
        <div className="relative mt-1.5 h-5 text-sm font-semibold tabular-nums text-[var(--color-text-secondary)]">
          {[18.5, 25, 30].map((limit) => (
            <span key={limit} className="absolute -translate-x-1/2" style={{ left: `${position(limit)}%` }}>
              {limit}
            </span>
          ))}
        </div>
      </div>
      {outside ? (
        <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">
          The bar shows BMI {START} to {END}. {formatBmi(bmi)} is {outside} that, so the marker sits at the end.
        </p>
      ) : null}
      <ul className="mt-2 text-sm" aria-label="Adult BMI categories">
        {BMI_CATEGORIES.map(({ id, label, range }) => {
          const active = id === category;
          const Icon = CATEGORY_ICON[id];
          return (
            <li
              key={id}
              data-tone={id}
              className={cn(
                "flex min-h-9 items-center gap-2.5 rounded-[var(--radius-sm)] border border-transparent px-2 py-1.5 text-[var(--color-text-secondary)]",
                active && "border-[var(--tone-border)] bg-[var(--tone-bg)] font-bold text-[var(--tone-text)]",
              )}
            >
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-[3px] bg-[var(--tone-solid)]" />
              <span className="min-w-0 flex-1">
                {label}
                {active ? <span className="font-semibold"> (this result)</span> : null}
              </span>
              <Icon className="hidden h-4 w-4 shrink-0 text-[var(--tone-text)] sm:block" aria-hidden />
              <span className="shrink-0 text-right tabular-nums sm:w-[7.25rem]">{range}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
