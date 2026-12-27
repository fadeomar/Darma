import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import PdfToImages from "./PdfToImages";

const toolId = "pdf-to-images";
const heading = "text-xl font-bold text-[var(--color-text-primary)]";
const link = "font-semibold text-[var(--color-text-primary)] underline underline-offset-4";

export function generateMetadata(): Metadata {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function PdfToImagesPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage
      tool={tool}
      headerSize="minimal"
      description="Turn PDF pages into JPG, PNG or WebP images in your browser. Choose the pages and size, then download them one by one or as a ZIP."
      article={(
        <section className="max-w-3xl space-y-3 text-base leading-7 text-[var(--color-text-secondary)]">
          <h2 className={heading}>How to turn a PDF into images</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Choose a PDF, or drop it on the page.</li>
            <li>Pick JPG, PNG or WebP, the pages you want and the resolution.</li>
            <li>Choose Convert, then download one image or all of them as a ZIP.</li>
          </ol>
          <h2 className={heading}>JPG, PNG or WebP?</h2>
          <p>Choose JPG for photos, scans and anything you want to email or upload. Choose PNG when small text, charts or line drawings must stay sharp. PNG files are usually larger, and scans can be many times larger. WebP makes small files for websites, but some older programs cannot open it. If your browser cannot save WebP, the choice does not appear. Firefox may also open the image in a new tab.</p>
          <h2 className={heading}>Which resolution should I use?</h2>
          <p>An A4 page at each setting:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Screen (96 dpi) is about 793 by 1122 pixels. Good for messages and web pages.</li>
            <li>Standard (150 dpi) is about 1240 by 1754 pixels. Good for slides and forms.</li>
            <li>Print (300 dpi) is about 2480 by 3508 pixels. Good for printing or zooming in.</li>
          </ul>
          <p>A higher resolution cannot add detail that is missing from a blurry scan.</p>
          <h2 className={heading}>What happens to your file</h2>
          <p>Your browser reads the PDF and makes the images on your device. We do not receive the file, its name or the images. Nothing is saved for you, so download your images before you close the page.</p>
          <h2 className={heading}>Limits</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>One PDF at a time, up to 50 MB and 300 pages. The images can come to 250 MB in total.</li>
            <li>PDFs that need a password cannot be opened.</li>
            <li>Images do not contain selectable text, links or form fields. People who use a screen reader cannot read them, so share the PDF too, or add a text version.</li>
            <li>Very large pages, such as posters, are made at a lower resolution. We tell you when this happens.</li>
            <li>Long or detailed PDFs may be slow on an older phone. Try fewer pages.</li>
          </ul>
          <p>To combine, reorder or rotate pages first, use <Link className={link} href="/tools/pdf-page-organizer">PDF Studio</Link>. To make the finished images smaller, use the <Link className={link} href="/tools/image-compressor-resizer">image compressor</Link>. See <Link className={link} href="/tools/pdf-center">all PDF tools</Link>.</p>
          <p className="text-sm">This tool uses open-source software. See the <a className={link} href="/licenses/pdf-tools.txt">licence notices</a>.</p>
        </section>
      )}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)) }} />
      <PdfToImages />
    </ToolPage>
  );
}
