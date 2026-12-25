import Link from "next/link";
import type { TechnologyCardData } from "../catalog";

const sectionClass = "mx-auto max-w-[var(--container-wide)] scroll-mt-28 px-4 pb-10 sm:px-6 lg:px-8";

/** Links from careers, learning paths and guides back to the technologies they involve. */
export function TechnologyLinks({ technologies, title, id = "related-technologies" }: { technologies: Array<Pick<TechnologyCardData, "slug" | "name" | "kind">>; title: string; id?: string }) {
  if (!technologies.length) return null;
  return (
    <section id={id} className={sectionClass}>
      <h2 className="text-2xl font-black text-[var(--color-text-primary)]">{title}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {technologies.map((item) => (
          <li key={item.slug}>
            <Link href={`/technologies/${item.slug}`} className="block h-full rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-4 py-3 transition hover:border-[var(--color-primary-border)] focus:outline-none focus-visible:shadow-[var(--focus-ring)]">
              <span className="block text-sm font-black text-[var(--color-text-primary)]">{item.name}</span>
              <span className="mt-1 block text-xs text-[var(--color-text-secondary)]">{item.kind}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
