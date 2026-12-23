import { type ReactNode } from "react";
import { ActionBar } from "@/components/ui";
import { ToolMobileActions } from "@/features/tools/components/ToolMobileActions";
import { cn } from "@/lib/cn";

export function ToolLayoutTextWorkbench({
  inputSlot,
  outputSlot,
  actionsSlot,
  primaryActionsSlot,
  optionsSlot,
  statsSlot,
  articleSlot,
}: {
  inputSlot: ReactNode;
  outputSlot: ReactNode;
  actionsSlot?: ReactNode;
  primaryActionsSlot?: ReactNode;
  optionsSlot?: ReactNode;
  statsSlot?: ReactNode;
  articleSlot?: ReactNode;
}) {
  return (
    <div data-tool-layout="text-workbench" className={cn("space-y-5 sm:space-y-6", primaryActionsSlot && "space-y-3 sm:space-y-4")}>
      <div className={cn("grid gap-5 lg:grid-cols-2 lg:items-stretch", primaryActionsSlot && "gap-3 lg:grid-rows-[auto_auto]")}>
        <div className="min-w-0 [&>section]:h-full" data-tool-column="input" data-tool-region="input">{inputSlot}</div>
        {primaryActionsSlot ? (
          <div className="min-w-0 lg:col-span-2 lg:col-start-1 lg:row-start-2">{primaryActionsSlot}</div>
        ) : null}
        <div id={primaryActionsSlot ? "tool-result" : undefined} className={cn("min-w-0 [&>section]:h-full", primaryActionsSlot && "scroll-mt-28 lg:col-start-2 lg:row-start-1")} data-tool-column="output" data-tool-region="output">{outputSlot}</div>
      </div>

      {actionsSlot ? (
        <>
          <ActionBar className="hidden md:flex" align="between">{actionsSlot}</ActionBar>
          <ToolMobileActions>{actionsSlot}</ToolMobileActions>
        </>
      ) : null}

      {(optionsSlot || statsSlot) ? (
        <div
          className={cn(
            "grid gap-5",
            optionsSlot && statsSlot && "lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] lg:items-start",
          )}
        >
          {optionsSlot ? <section className="min-w-0">{optionsSlot}</section> : null}
          {statsSlot ? (
            <aside className={cn("min-w-0", optionsSlot && "lg:sticky lg:top-[6.75rem]")}>{statsSlot}</aside>
          ) : null}
        </div>
      ) : null}

      {articleSlot ? <section className="min-w-0">{articleSlot}</section> : null}
    </div>
  );
}
