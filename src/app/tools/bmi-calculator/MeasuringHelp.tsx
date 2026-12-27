import { ChevronDown, Ruler } from "lucide-react";
import type { ReactNode } from "react";
import { HeightIllustration, WaistIllustration } from "./Illustrations";
import { SOURCES } from "./sources";

const steps = "list-decimal space-y-1 pl-5";
const source = "font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4 focus-visible:[box-shadow:var(--focus-ring)]";

function SourceLink({ of: { href, label } }: { of: { href: string; label: string } }) {
  return <a href={href} target="_blank" rel="noreferrer" className={source}>{label} (opens in a new tab)</a>;
}

export function WaistSteps() {
  return (
    <>
      <ol className={steps}>
        <li>Find your lowest rib and the top of your hip bone, at the side of your body.</li>
        <li>Wrap the tape around your body halfway between them. This is about level with your belly button.</li>
        <li>Breathe out naturally. Do not pull your tummy in.</li>
        <li>Read the tape where it meets.</li>
      </ol>
      <p className="mt-2 text-xs leading-5">Source: <SourceLink of={SOURCES.nhsWaistMethod} /></p>
    </>
  );
}

export function HeightSteps() {
  return (
    <>
      <ol className={steps}>
        <li>Take off your shoes and anything on your head. Stand on a hard, flat floor.</li>
        <li>Stand straight with your back to a wall, feet flat and together, looking ahead.</li>
        <li>Ask someone to rest a book flat on your head, level and touching the wall.</li>
        <li>Mark the wall at the bottom of the book, then measure from the floor to the mark.</li>
      </ol>
      <p className="mt-2 text-xs leading-5">
        If you cannot stand this way, a recent height from a health appointment also works. Source: <SourceLink of={SOURCES.cdcHeight} />
      </p>
    </>
  );
}

/** A details element: works by touch, keyboard and before scripts load. */
function Help({ title, picture, children }: { title: string; picture: ReactNode; children: ReactNode }) {
  return (
    <details className="group/help rounded-[var(--radius-md)] open:mt-2 open:border open:border-[var(--color-border-default)] open:bg-[var(--color-surface-raised)]">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[var(--radius-sm)] px-1 text-sm font-semibold text-[var(--color-accent-text)] outline-none hover:underline hover:underline-offset-4 focus-visible:[box-shadow:var(--focus-ring)] group-open/help:px-4 [&::-webkit-details-marker]:hidden">
        <Ruler className="h-4 w-4 shrink-0" aria-hidden />
        {title}
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open/help:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="space-y-3 px-4 pb-4 text-sm leading-6 text-[var(--color-text-secondary)]">
        {picture}
        <div>{children}</div>
      </div>
    </details>
  );
}

export const HeightHelp = () => (
  <Help title="How to measure your height" picture={<HeightIllustration />}><HeightSteps /></Help>
);
export const WaistHelp = () => (
  <Help title="How to measure your waist" picture={<WaistIllustration />}><WaistSteps /></Help>
);
