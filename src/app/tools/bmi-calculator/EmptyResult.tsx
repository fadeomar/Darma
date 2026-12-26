import { AlertCircle, Calculator, Equal, RefreshCw, Scale, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui";
import { BMI_CATEGORIES } from "./bmi";
import { IconChip } from "./tones";

const YOU_WILL_SEE = [
  { icon: Calculator, tone: "underweight", title: "Your BMI", text: "Worked out from your height and weight." },
  { icon: Equal, tone: "normal", title: "Where it sits", text: "The adult category, shown on a simple scale." },
  { icon: Scale, tone: "overweight", title: "Some context", text: "What BMI can and cannot tell you." },
] as const;

/** Before the first calculation. No numbers here, so nothing looks like a result. */
export function EmptyResult({ hasErrors, onExample }: { hasErrors: boolean; onExample: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3">
        <IconChip icon={hasErrors ? AlertCircle : Calculator} tone="info" className="h-12 w-12" />
        <h2 className="text-xl font-bold leading-7 text-[var(--color-text-primary)]">
          {hasErrors ? "Check your measurements" : "Your result will appear here"}
        </h2>
      </div>
      <p className="mt-3 text-base leading-7 text-[var(--color-text-secondary)]">
        {hasErrors
          ? "There is no result yet. Fix the highlighted answers, then select Calculate BMI."
          : "Enter your height and weight, then select Calculate BMI."}
      </p>
      <div aria-hidden className="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-[var(--radius-full)]">
        {BMI_CATEGORIES.map(({ id }) => (
          <span key={id} data-tone={id} className="flex-1 border border-[var(--tone-border)] bg-[var(--tone-bg)] first:rounded-l-full last:rounded-r-full" />
        ))}
      </div>
      <ul className="mt-5 grid gap-4">
        {YOU_WILL_SEE.map(({ icon, tone, title, text }) => (
          <li key={title} className="flex items-start gap-3">
            <IconChip icon={icon} tone={tone} />
            <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
              <strong className="block leading-5 text-[var(--color-text-primary)]">{title}</strong> {text}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-5">
        <Button variant="outline" onClick={onExample}>See an example</Button>
        <p className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--color-accent-text)]" aria-hidden />
          Your measurements stay in your browser
        </p>
      </div>
    </div>
  );
}

/** After an edit. The old number is gone, because it no longer matches the form. */
export function StaleResult({ onUpdate }: { onUpdate: () => void }) {
  return (
    <div data-tone="info" className="rounded-[var(--radius-lg)] border border-dashed border-[var(--tone-solid)] bg-[var(--tone-bg)] p-4 sm:p-5">
      <h2 className="flex items-center gap-3 text-xl font-bold leading-7 text-[var(--tone-text)]">
        <RefreshCw className="h-6 w-6 shrink-0" aria-hidden />
        Result needs updating
      </h2>
      <p className="mt-2 text-base leading-7 text-[var(--color-text-primary)]">
        Your answers have changed since the last calculation, so the old result has been removed.
      </p>
      <Button className="mt-4" leftIcon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={onUpdate}>Update result</Button>
    </div>
  );
}
