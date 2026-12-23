import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import PdfPageOrganizer from "./PdfPageOrganizer";

const toolId = "pdf-page-organizer";

export function generateMetadata(): Metadata {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function PdfPageOrganizerPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage
      tool={tool}
      maxWidth="wide"
      intro={(
        <p className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <ShieldCheck aria-hidden className="size-4" /> Your PDFs stay on your device.
        </p>
      )}
      article={(
        <section className="space-y-3 text-sm leading-6 text-[var(--color-text-secondary)]">
          <h2 className="text-xl font-bold text-[var(--color-text-primary)]">Merge or extract pages from a PDF</h2>
          <p>Add your files and arrange the page previews in the order you want. Drag a page by its handle, or select it and use Earlier or Later. Use Preview to inspect a page at a larger size. Select pages by range to move, duplicate, rotate, remove, or export them together.</p>
          <p>Download PDF saves the full arrangement. Export selected saves only the pages you marked, in their displayed order. The output is a new document, so original digital signatures and document-level features such as bookmarks or interactive forms may be lost.</p>
        </section>
      )}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)) }} />
      <PdfPageOrganizer />
    </ToolPage>
  );
}
