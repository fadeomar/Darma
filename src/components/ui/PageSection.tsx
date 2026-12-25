import type { ReactNode } from "react";

export default function PageSection({
  eyebrow,
  title,
  description,
  headingLevel = 2,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  /** Use 1 only when this section is the main heading of the page. */
  headingLevel?: 1 | 2;
  children: ReactNode;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 max-w-3xl">
        {eyebrow ? (
          <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">
            {eyebrow}
          </p>
        ) : null}
        <Heading className="text-3xl font-black tracking-[-0.035em] text-[var(--color-text-primary)] sm:text-4xl">
          {title}
        </Heading>
        {description ? (
          <p className="mt-3 text-base leading-7 text-[var(--color-text-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
