import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";

export const articleLink = "font-semibold text-[var(--color-text-primary)] underline underline-offset-4";

export function pdfToolMetadata(id: string): Metadata {
  const tool = getToolRegistry().getById(id);
  return tool ? buildToolMetadata(tool) : {};
}

/** Page around a one-step PDF tool. `sections` are written for that tool. */
export function PdfToolPage({ id, description, sections, limits, faqs = [], children }: {
  id: string;
  description: string;
  sections: ReadonlyArray<{ title: string; body: ReactNode }>;
  limits: ReadonlyArray<ReactNode>;
  faqs?: ReadonlyArray<{ question: string; answer: ReactNode }>;
  children: ReactNode;
}) {
  const tool = getToolRegistry().getById(id);
  if (!tool) notFound();
  const heading = "text-xl font-bold text-[var(--color-text-primary)]";
  return (
    <ToolPage
      tool={tool}
      headerSize="minimal"
      description={description}
      article={(
        <section className="max-w-3xl space-y-3 text-base leading-7 text-[var(--color-text-secondary)] [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
          {sections.map(({ title, body }) => (
            <div key={title} className="space-y-2">
              <h2 className={heading}>{title}</h2>
              {body}
            </div>
          ))}
          {tool.useCases?.length ? (
            <div className="space-y-2">
              <h2 className={heading}>When this helps</h2>
              <ul className="!list-none !pl-0 grid grid-cols-[minmax(0,1fr)] gap-2 !space-y-0 sm:grid-cols-2">
                {tool.useCases.map((useCase) => (
                  <li key={useCase} className="flex items-start gap-2 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] px-3 py-2 text-[var(--color-text-primary)]">
                    <Check aria-hidden className="mt-1.5 size-4 shrink-0 text-[var(--color-accent-text)]" />{useCase}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {faqs.length ? (
            <div className="space-y-2">
              <h2 className={heading}>Questions</h2>
              {faqs.map(({ question, answer }) => (
                <details key={question} className="rounded-lg border border-[var(--color-border-default)] px-3 py-2">
                  <summary className="min-h-8 cursor-pointer font-semibold text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)]">{question}</summary>
                  <div className="pt-1">{answer}</div>
                </details>
              ))}
            </div>
          ) : null}
          <h2 className={heading}>Limits</h2>
          <ul>{limits.map((limit, index) => <li key={index}>{limit}</li>)}</ul>
          <p>Your browser does the work on your device. We do not receive your file or its name, and nothing is saved for you. See <Link className={articleLink} href="/tools/pdf-center">all PDF tools</Link>.</p>
          <p className="text-sm">This tool uses open-source software. See the <a className={articleLink} href="/licenses/pdf-tools.txt">licence notices</a>.</p>
        </section>
      )}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)) }} />
      {children}
    </ToolPage>
  );
}
