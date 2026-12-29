import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getPublicTools } from "@/features/tools";
import { buildToolBreadcrumbJsonLd } from "@/features/tools/seo";
import { absoluteUrl, DEFAULT_OG_IMAGE } from "@/features/tools/seo/site";
import { PdfCenter } from "./PdfCenter";
import { PDF_GROUPS } from "./services";

const title = "PDF Center: Free PDF Tools That Run in Your Browser";
const description = "Merge, sign, fill in, convert, compress and protect PDFs without uploading them. Free, with no account and no watermark, in English and Arabic.";
const url = "/tools/pdf-center";
const heading = "text-xl font-bold text-[var(--color-text-primary)]";
const link = "font-semibold text-[var(--color-text-primary)] underline underline-offset-4";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "website", images: [DEFAULT_OG_IMAGE] },
  twitter: { card: "summary_large_image", title, description, images: [DEFAULT_OG_IMAGE.url] },
};

export default function PdfCenterPage() {
  const used = new Set(PDF_GROUPS.flatMap((group) => group.services.map((service) => service.tool)));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "PDF Center",
    description,
    url: absoluteUrl(url),
    hasPart: getPublicTools().filter((tool) => used.has(tool.id)).map((tool) => ({ "@type": "WebApplication", name: tool.title, url: absoluteUrl(tool.href) })),
  };
  return (
    <div className="mx-auto max-w-[var(--container-page)] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolBreadcrumbJsonLd({ title: "PDF Center", href: url })).replace(/</g, "\\u003c") }} />
      <header>
        <Link href="/tools" className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-sm)] text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)]">
          <ArrowLeft className="size-4" aria-hidden /> Tools
        </Link>
        <h1 className="text-3xl font-black tracking-[-0.03em] text-[var(--color-text-primary)] sm:text-4xl">PDF Center</h1>
        <p className="mt-2 max-w-3xl text-base leading-7 text-[var(--color-text-secondary)]">Free tools for everyday PDF tasks. Pick a task, choose your file and download the result.</p>
        <p className="mt-3 flex max-w-3xl items-start gap-2 text-base leading-7 text-[var(--color-text-secondary)]">
          <ShieldCheck aria-hidden className="mt-1 size-5 shrink-0 text-[var(--color-accent-text)]" />
          <span><strong className="text-[var(--color-text-primary)]">Your files stay on your device.</strong> Your browser does the work, so nothing is uploaded. No account, email or watermark.</span>
        </p>
      </header>
      <div className="mt-6"><PdfCenter /></div>
      <section className="mt-10 max-w-3xl space-y-3 text-base leading-7 text-[var(--color-text-secondary)]">
        <h2 className={heading}>One task, or several?</h2>
        <p>Most tools here do one job in a few steps. When you need to see and change pages, such as putting them in order, signing and then adding a note, use <Link className={link} href="/tools/pdf-page-organizer">PDF Studio</Link>. It keeps everything open in one place until you download.</p>
        <h2 className={heading}>Common jobs</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Send back a form:</strong> <Link className={link} href="/tools/fill-pdf-form">fill it in</Link>, <Link className={link} href="/tools/pdf-page-organizer?task=sign">sign it</Link>, then <Link className={link} href="/tools/flatten-pdf">flatten it</Link>.</li>
          <li><strong>Tidy up a scan:</strong> <Link className={link} href="/tools/remove-blank-pages">remove blank pages</Link>, <Link className={link} href="/tools/crop-pdf">crop the edges</Link>, then <Link className={link} href="/tools/pdf-ocr">make it searchable</Link>.</li>
          <li><strong>Email something private:</strong> <Link className={link} href="/tools/pdf-metadata">remove hidden details</Link>, <Link className={link} href="/tools/compress-pdf">make it smaller</Link>, then <Link className={link} href="/tools/protect-pdf">add a password</Link>.</li>
          <li><strong>Check a new version:</strong> <Link className={link} href="/tools/compare-pdf">compare it</Link> with the old one.</li>
        </ul>
        <h2 className={heading}>How can I check that nothing is uploaded?</h2>
        <p>Open a tool, choose your file, then turn off your internet connection. The tools still work, because the file never leaves your browser. (To read scans, the software for your language must be downloaded once first.) Like other pages on this site, these pages may count visits, but they do not record your files, their names or what is in them.</p>
        <h2 className={heading}>Limits</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Files can be up to 50 MB and 300 pages. Older phones may struggle with large files.</li>
          <li>PDFs with a password must be unlocked first. You need to know the password.</li>
          <li>Text that is already in a PDF cannot be changed. You can add new text on top.</li>
          <li>Converting to and from Word and Excel moves the content, not the exact design.</li>
          <li>Nothing is saved for you. Download your work before you close the page.</li>
        </ul>
        <p className="text-sm">These tools use open-source software. See the <a className={link} href="/licenses/pdf-tools.txt">licence notices</a>.</p>
      </section>
    </div>
  );
}
