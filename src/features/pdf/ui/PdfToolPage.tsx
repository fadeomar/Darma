import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
export function PdfToolPage({ id, description, sections, limits, children }: {
  id: string;
  description: string;
  sections: ReadonlyArray<{ title: string; body: ReactNode }>;
  limits: ReadonlyArray<ReactNode>;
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
