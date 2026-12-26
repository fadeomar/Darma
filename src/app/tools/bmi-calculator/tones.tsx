import { ArrowDown, ArrowUp, ChevronsUp, Equal, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { BmiCategory } from "./bmi";

export type Tone = BmiCategory | "info";

/**
 * Icons show position against the reference range and nothing else. Ticks,
 * crosses and warning signs would turn a category into a verdict.
 */
export const CATEGORY_ICON: Record<BmiCategory, LucideIcon> = {
  underweight: ArrowDown,
  normal: Equal,
  overweight: ArrowUp,
  obese: ChevronsUp,
};

/** Small tinted square that holds an icon. */
export function IconChip({ icon: Icon, tone, className }: { icon: LucideIcon; tone: Tone; className?: string }) {
  return (
    <span
      aria-hidden
      data-tone={tone}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--tone-border)] bg-[var(--tone-bg)] text-[var(--tone-text)]",
        className,
      )}
    >
      <Icon className="h-[1.15rem] w-[1.15rem]" />
    </span>
  );
}

export function Callout({ icon: Icon, tone, title, children }: { icon: LucideIcon; tone: Tone; title?: string; children: ReactNode }) {
  return (
    <div data-tone={tone} className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--tone-border)] bg-[var(--tone-bg)] px-4 py-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--tone-text)]" aria-hidden />
      <div className="min-w-0 space-y-1 text-sm leading-6 text-[var(--color-text-primary)]">
        {title ? <p className="font-bold text-[var(--tone-text)]">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}
