export default function SectionHeading({
  eyebrow,
  title,
  description,
  headingLevel = 2,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  headingLevel?: 1 | 2;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className="max-w-3xl">
      {eyebrow ? (
        <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">
          {eyebrow}
        </p>
      ) : null}
      <Heading className="mt-2 darma-balanced-heading text-3xl font-black tracking-[-0.035em] text-[var(--color-text-primary)]">
        {title}
      </Heading>
      {description ? (
        <p className="mt-3 darma-pretty-copy text-base leading-7 text-[var(--color-text-secondary)]">
          {description}
        </p>
      ) : null}
    </div>
  );
}
