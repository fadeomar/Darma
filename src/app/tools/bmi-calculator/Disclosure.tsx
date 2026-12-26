import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Native details element, so it works with a keyboard and before hydration. */
export function Disclosure({
  icon: Icon,
  title,
  hint,
  children,
  open,
  onOpenChange,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}) {
  return (
    <details
      open={open}
      onToggle={onOpenChange ? (event) => onOpenChange(event.currentTarget.open) : undefined}
      className={cn(
        "group rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)]",
        className,
      )}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-md)] px-4 py-2.5 outline-none hover:bg-[var(--color-control-hover)] focus-visible:[box-shadow:var(--focus-ring)] [&::-webkit-details-marker]:hidden">
        {Icon ? <Icon className="h-5 w-5 shrink-0 text-[var(--color-accent-text)]" aria-hidden /> : null}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-[var(--color-text-primary)]">{title}</span>
          {hint ? <span className="block text-xs leading-5 text-[var(--color-text-secondary)]">{hint}</span> : null}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-text-secondary)] transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="border-t border-[var(--color-border-subtle)] p-4">{children}</div>
    </details>
  );
}
