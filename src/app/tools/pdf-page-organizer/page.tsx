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
          <p>PDF Studio was previously called PDF Page Organizer.</p>
          <p>Add your files and arrange the page previews in the order you want. Drag a page by its handle, or select it and use Earlier or Later. Use Preview to inspect a page at a larger size, then use Edit page to add a highlight, text, or a visible signature. A visible signature is a picture on the page, not a certificate-based digital signature. Select pages by range to move, duplicate, rotate, remove, or export them together.</p>
          <p>Download all pages saves the full arrangement. Export selected saves only the pages you marked, in their displayed order. The output is a new document, so original digital signatures and document-level features such as bookmarks or interactive forms may be lost.</p>
          <h2 className="text-xl font-bold text-[var(--color-text-primary)]">Your work is not saved for you</h2>
          <p>Files, changes and signatures stay in this tab only. They are not uploaded or stored. If you have changes you have not downloaded, we warn you before you leave. Some browsers, mainly on phones and tablets, may not show a warning when you close the tab or switch apps, so download when you want to keep your work.</p>
          <h2 className="text-xl font-bold text-[var(--color-text-primary)]">Limits</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Up to 50 MB and 300 pages in one workspace.</li>
            <li>Encrypted and password-protected PDFs cannot be opened, including files that only restrict printing or editing.</li>
            <li>You can add text, but you cannot edit the text already in a PDF. Highlights cover an area and do not select the words underneath.</li>
            <li>Added text is written as real text in Latin and Arabic scripts. If it contains a character our fonts do not have, such as an emoji, that block is saved as a picture.</li>
            <li>Arabic text looks as it does in the editor, but some PDF readers copy or search it with spaces or punctuation in the wrong place, mostly where Arabic meets numbers or English.</li>
            <li>Undo covers page changes. Redo is available for marks while the page editor is open.</li>
          </ul>
        </section>
      )}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)) }} />
      <PdfPageOrganizer />
    </ToolPage>
  );
}
