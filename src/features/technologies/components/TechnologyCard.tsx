import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import type { TechnologyCardData } from "../catalog";

export function TechnologyCard({ technology, headingLevel: Heading = "h3" }: { technology: TechnologyCardData; headingLevel?: "h2" | "h3" }) {
  return (
    <Link href={`/technologies/${technology.slug}`} className="group block h-full rounded-[var(--radius-lg)] focus:outline-none focus:shadow-[var(--focus-ring)]">
      <Card variant="interactive" padding="lg" className="flex h-full flex-col">
        <Badge variant="outline" className="self-start">{technology.kind}</Badge>
        <Heading className="mt-4 text-xl font-black tracking-[-0.03em] text-[var(--color-text-primary)] transition group-hover:text-[var(--color-primary-text-strong)]">{technology.name}</Heading>
        <p className="mt-2 flex-1 text-sm leading-7 text-[var(--color-text-secondary)]">{technology.summary}</p>
        <span className="mt-5 inline-flex items-center gap-2 text-sm font-black text-[var(--color-primary-text-strong)]" aria-hidden>Read more<ArrowRight className="darma-link-arrow h-4 w-4" /></span>
      </Card>
    </Link>
  );
}
