import { Card } from "@/components/ui";
import type { GameGuideSection } from "../seo/gameSeoContent";

export function GameGuide({ title, sections }: { title: string; sections: GameGuideSection[] }) {
  return (
    <Card as="section" variant="default" padding="lg" className="mt-6" aria-labelledby="game-guide-title">
      <h2 id="game-guide-title" className="text-2xl font-black tracking-[-0.035em] text-[var(--color-text-primary)]">
        {title} guide
      </h2>
      <div className="mt-5 grid gap-x-10 gap-y-7 md:grid-cols-2">
        {sections.map((section) => (
          <div key={section.title} className="min-w-0">
            <h3 className="text-lg font-black tracking-[-0.02em] text-[var(--color-text-primary)]">{section.title}</h3>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">
                {paragraph}
              </p>
            ))}
            {section.list ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-7 text-[var(--color-text-secondary)]">
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
    </Card>
  );
}
