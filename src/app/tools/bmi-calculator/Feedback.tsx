import { AlertCircle, CircleCheck } from "lucide-react";
import { cn } from "@/lib/cn";

export type Message = { ok: boolean; text: string };

/** The live region stays on the page, so each new message is read out. */
export function Feedback({ message, className }: { message: Message | null; className?: string }) {
  const Icon = message?.ok ? CircleCheck : AlertCircle;
  return (
    <div role="status" className={cn("empty:m-0", className)}>
      {message?.text ? (
        <p
          className={cn(
            "flex items-start gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-sm font-semibold leading-5",
            message.ok
              ? "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success-text)]"
              : "border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]",
          )}
        >
          <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
