import { cn } from "@/lib/cn";
import { BMI_CATEGORIES, formatBmi, type BmiCategory } from "./bmi";

const START = 15;
const END = 40;
const position = (bmi: number) =>
  ((Math.min(END, Math.max(START, bmi)) - START) / (END - START)) * 100;

/**
 * Segment widths are proportional to the BMI values they cover. The current
 * category is marked by position, a label and weight as well as colour, and
 * every category uses the same colour when active, so none reads as an alarm.
 * The bar is decorative for assistive technology: the list says the same thing.
 */
export function BmiScale({ bmi, category }: { bmi: number; category: BmiCategory }) {
  const outside = bmi < START ? "below" : bmi > END ? "above" : null;
  return (
    <div>
      <h3 className="text-sm font-bold text-[var(--color-text-primary)]">Where this sits on the adult scale</h3>
      <div aria-hidden className="mt-3" data-testid="bmi-scale">
        <div className="relative h-5">
          <svg
            viewBox="0 0 16 10"
            className="absolute bottom-0.5 h-3 w-4 -translate-x-1/2 fill-[var(--color-text-primary)]"
            style={{ left: `${position(bmi)}%` }}
            data-marker={position(bmi).toFixed(2)}
          >
            <path d="M0 0h16L8 10z" />
          </svg>
        </div>
        <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-[var(--radius-full)]">
          {BMI_CATEGORIES.map(({ id, min, max }) => (
            <span
              key={id}
              className={id === category ? "bg-[var(--color-accent-text)]" : "bg-[var(--color-border-strong)]"}
              style={{ flex: `${Math.min(END, max) - Math.max(START, min)} 0 0%` }}
            />
          ))}
        </div>
        <div className="relative mt-1 h-5 font-mono text-xs text-[var(--color-text-secondary)]">
          {[18.5, 25, 30].map((limit) => (
            <span key={limit} className="absolute -translate-x-1/2" style={{ left: `${position(limit)}%` }}>
              {limit}
            </span>
          ))}
        </div>
      </div>
      {outside ? (
        <p className="mb-1 text-xs text-[var(--color-text-secondary)]">
          {formatBmi(bmi)} is {outside} the part of the scale drawn here ({START} to {END}).
        </p>
      ) : null}
      <ul className="mt-1 divide-y divide-[var(--color-border-subtle)] text-sm" aria-label="Adult BMI categories">
        {BMI_CATEGORIES.map(({ id, label, range }) => {
          const active = id === category;
          return (
            <li
              key={id}
              className={cn(
                "flex items-center justify-between gap-3 px-2 py-1.5 text-[var(--color-text-secondary)]",
                active && "rounded-[var(--radius-sm)] bg-[var(--color-accent-soft)] font-bold text-[var(--color-text-primary)]",
              )}
            >
              <span>
                {label}
                {active ? <span className="font-normal"> (this result)</span> : null}
              </span>
              <span className="shrink-0 tabular-nums">{range}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
