import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookmarkX } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { safeExternalHref, type AlternativeCoverage, type ArchivedResourceView } from "../lib/savedResources";

const COVERAGE: Record<AlternativeCoverage, string> = {
  "same-project": "Same project",
  equivalent: "Does the same job",
  partial: "Covers part of it",
};

type Props = { resources: ArchivedResourceView[]; unknownCount: number; onRemove: (id: string) => void };

/** Saved items that left the catalogue. Shown so nothing a visitor saved disappears without an explanation. */
export function ArchivedSavedResources({ resources, unknownCount, onRemove }: Props) {
  if (!resources.length && !unknownCount) return null;

  return (
    <section aria-labelledby="archived-saved-title" className="mt-10">
      <h3 id="archived-saved-title" tabIndex={-1} className="scroll-mt-24 text-2xl font-black tracking-[-0.02em] text-[var(--color-text-primary)]">
        Saved, but no longer available
      </h3>
      {resources.length ? (
        <>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-secondary)]">
            These pages have moved, closed or stopped working, so we no longer link to them. You can use the options listed with each one instead. Search and filters do not change this list.
          </p>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {resources.map((resource) => (
              <li key={resource.id}>
                <Card padding="md" className="flex h-full flex-col">
                  <h4 className="text-base font-bold text-[var(--color-text-primary)]">{resource.name}</h4>
                  <p className="mt-1 break-all font-mono text-xs text-[var(--color-text-secondary)]">{resource.originalUrl}</p>
                  <p className="mt-3 text-sm leading-6 text-[var(--color-text-secondary)]">{resource.reason}</p>
                  {resource.alternatives.length ? (
                    <ul className="mt-4 flex-1 space-y-3" aria-label={`Alternatives to ${resource.name}`}>
                      {resource.alternatives.map((alternative) => {
                        const href = alternative.external ? safeExternalHref(alternative.href) : alternative.href;
                        const linkClass = "inline-flex min-h-6 items-center gap-1.5 text-sm font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4";
                        return (
                          <li key={alternative.href}>
                            <div className="flex flex-wrap items-center gap-2">
                              {href === null ? (
                                <span className="text-sm font-semibold text-[var(--color-text-primary)]">{alternative.label}</span>
                              ) : alternative.external ? (
                                <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                                  {alternative.label}
                                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                                  <span className="sr-only">(opens in a new tab)</span>
                                </a>
                              ) : (
                                <Link href={href} className={linkClass}>
                                  {alternative.label} on Darma
                                  <ArrowRight className="h-4 w-4" aria-hidden />
                                </Link>
                              )}
                              <Badge variant="outline" className="normal-case tracking-normal">{COVERAGE[alternative.coverage]}</Badge>
                            </div>
                            {alternative.note ? <p className="mt-1 text-xs leading-5 text-[var(--color-text-secondary)]">{alternative.note}</p> : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-4 flex-1 text-sm text-[var(--color-text-secondary)]">We have not found an alternative yet.</p>
                  )}
                  <div className="mt-5 border-t border-[var(--color-border-subtle)] pt-4">
                    <Button variant="ghost" size="sm" onClick={() => onRemove(resource.id)} aria-label={`Remove ${resource.name} from saved resources`} leftIcon={<BookmarkX className="h-3.5 w-3.5" aria-hidden />}>
                      Remove
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {unknownCount ? (
        <p className="mt-4 text-sm leading-6 text-[var(--color-text-secondary)]">
          {unknownCount === 1 ? "1 saved item does not match" : `${unknownCount} saved items do not match`} anything in the current library. We have kept {unknownCount === 1 ? "it" : "them"} in your saved list on this device.
        </p>
      ) : null}
    </section>
  );
}
