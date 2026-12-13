import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const layouts = {
  options: "grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2",
  exports: "grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2 [&>button]:min-w-0 [&>button]:whitespace-normal [&>button]:px-2.5 [&>button]:py-2 [&>button]:leading-5 [&>button>svg]:shrink-0",
  audit: "grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3",
  metrics: "grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-3",
} as const;

export function ChallengeResponsiveGrid({
  kind,
  children,
  className,
}: {
  kind: keyof typeof layouts;
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("grid min-w-0", layouts[kind], className)}>{children}</div>;
}
