import Link from "next/link";
import { getElementCoreEntities } from "@/features/elements/lib/elementCoreSource";
import { PROJECT_SEARCH_COPY } from "@/features/elements/seo/projectSearchCopy";

const plainName = (name: string) => name.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s+/g, " ").trim();

/** Every public project by name. The grid above shows 12 at a time, so without this list some projects had no link to them. */
export async function ProjectIndex() {
  const projects = (await getElementCoreEntities())
    .map((project) => ({ href: project.href, name: PROJECT_SEARCH_COPY[project.href.split("/").pop() ?? ""]?.title ?? plainName(project.title) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!projects.length) return null;

  return (
    <section aria-labelledby="project-index-title" className="mx-auto mt-12 max-w-[var(--container-wide)]">
      <h2 id="project-index-title" className="text-2xl font-black tracking-[-0.02em] text-[var(--color-text-primary)]">All {projects.length} projects by name</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-secondary)]">
        You can also <Link href="/categories" className="font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4">browse by category</Link> or see the <Link href="/collections" className="font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4">main sections of Darma</Link>.
      </p>
      <details className="mt-4 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-4">
        <summary className="min-h-6 cursor-pointer text-sm font-bold text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)]">Show the list</summary>
        <ul className="mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => <li key={project.href}><Link href={project.href} prefetch={false} className="inline-flex min-h-7 items-center text-sm text-[var(--color-text-secondary)] underline decoration-[var(--color-border-strong)] underline-offset-4 hover:text-[var(--color-primary-text-strong)]">{project.name}</Link></li>)}
        </ul>
      </details>
    </section>
  );
}
