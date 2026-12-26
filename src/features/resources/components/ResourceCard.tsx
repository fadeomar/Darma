import Link from "next/link";
import { ArrowUpRight, Bookmark, BookOpen, History, ShieldCheck, TriangleAlert } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { ResourceCardArtwork } from "@/components/visuals";
import type { ResourceType } from "../schema";
import { safeExternalHref } from "../lib/savedResources";
import type { ExplorerResource } from "../lib/searchResources";
import { ResourceLogo } from "./ResourceLogo";

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = { documentation: "Documentation", course: "Course", tutorial: "Tutorial", tool: "Tool", generator: "Generator", community: "Community", reference: "Reference", "asset-library": "Asset library" };
const PRICE = { free: "Free", freemium: "Free plan", paid: "Paid" } as const;
const checkedDate = (value: string) => new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value));

function ReviewState({ review }: { review: ExplorerResource["review"] }) {
  if (review.status === "verified") return <>Reviewed</>;
  if (review.status === "source-checked" && review.lastChecked) return <>Sources checked {checkedDate(review.lastChecked)}</>;
  return <>Not reviewed yet</>;
}

type Props = { resource: ExplorerResource; saved: boolean; onToggleSaved: (id: string) => void; pathLinks?: { title: string; href: string }[] };

export function ResourceCard({ resource, saved, onToggleSaved, pathLinks = [] }: Props) {
  const href = safeExternalHref(resource.url);
  const warning = resource.availability === "unreachable" ? "We could not reach this site when we last checked." : resource.availability === "insecure" ? "This site has no valid security certificate. Your browser may warn you." : null;
  const upkeep = resource.maintenance === "archived" ? "Its owner has archived the code." : resource.maintenance === "dormant" ? "No code change for over 3 years." : null;
  const facts = [resource.pricing !== "unknown" ? PRICE[resource.pricing] : null, resource.levels[0] ? resource.levels[0][0].toUpperCase() + resource.levels[0].slice(1) : null, resource.license ? `${resource.license} licence` : null].filter(Boolean);

  return (
    <Card as="article" variant="interactive" padding="md" className="flex h-full flex-col overflow-hidden">
      <ResourceCardArtwork resource={resource} />
      <div className="mt-4 flex items-start gap-3">
        <ResourceLogo resource={resource} />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-6 text-[var(--color-text-primary)] [overflow-wrap:anywhere]">{resource.name}</h3>
          <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-secondary)] [overflow-wrap:anywhere]">{resource.publisher ? `By ${resource.publisher}` : resource.domain}</p>
        </div>
        <button type="button" aria-label={saved ? `Remove ${resource.name} from saved resources` : `Save ${resource.name}`} aria-pressed={saved} onClick={() => onToggleSaved(resource.id)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] transition hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary-text-strong)] focus-visible:shadow-[var(--focus-ring)]">
          <Bookmark className={`h-4 w-4 ${saved ? "fill-current text-[var(--color-primary-text-strong)]" : ""}`} aria-hidden />
        </button>
      </div>
      <p className="mt-4 flex-1 text-sm leading-6 text-[var(--color-text-secondary)]">{resource.summary}</p>
      {warning ? <p className="mt-3 flex items-start gap-2 text-sm font-semibold leading-6 text-[var(--color-warning-text)]"><TriangleAlert className="mt-1 h-4 w-4 shrink-0" aria-hidden />{warning}</p> : null}
      {upkeep ? <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-[var(--color-text-secondary)]"><History className="mt-1 h-4 w-4 shrink-0" aria-hidden />{upkeep}</p> : null}
      <div className="mt-4 flex flex-wrap gap-1.5">
        <Badge variant="soft">{RESOURCE_TYPE_LABELS[resource.resourceType]}</Badge>
        {resource.publisherType === "official" ? <Badge variant="success" className="gap-1 normal-case tracking-normal"><ShieldCheck className="h-3 w-3" aria-hidden />Official</Badge> : null}
        {facts.map((fact) => <Badge key={fact} variant="outline" className="normal-case tracking-normal">{fact}</Badge>)}
      </div>
      {pathLinks.length ? (
        <div className="mt-4 rounded-[var(--radius-sm)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-primary-text-strong)]"><BookOpen className="h-3.5 w-3.5" aria-hidden />Used in the Darma Atlas</p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">{pathLinks.slice(0, 3).map((path) => <Link key={path.href} href={path.href} className="inline-flex min-h-6 items-center text-xs font-semibold text-[var(--color-text-primary)] underline decoration-[var(--color-primary-border)] underline-offset-4 hover:text-[var(--color-primary-text-strong)]">{path.title}</Link>)}</div>
        </div>
      ) : null}
      <div className="mt-5 border-t border-[var(--color-border-subtle)] pt-4">
        {resource.related ? <Link href={resource.related.href} className="mb-3 inline-flex min-h-6 items-center text-sm font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4">Or use Darma's {resource.related.title}</Link> : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--color-text-secondary)]"><ReviewState review={resource.review} /></span>
          {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="group inline-flex min-h-6 items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)] transition hover:text-[var(--color-primary-text-strong)]">Visit<span className="sr-only"> {resource.name} (opens in a new tab)</span><ArrowUpRight className="h-4 w-4" aria-hidden /></a> : <span className="text-xs text-[var(--color-text-secondary)]">Link unavailable</span>}
        </div>
      </div>
    </Card>
  );
}
