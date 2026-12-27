import Link from "next/link";
import { articleLink, PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import SplitPdf from "./SplitPdf";

const id = "split-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to split a PDF",
    body: <><ol><li>Choose a PDF.</li><li>Pick how to split it. For ranges, put a comma between new files. For example, 1-3, 4-6 makes two PDFs.</li><li>Choose Split PDF, then download the files one by one or as a ZIP.</li></ol></>,
  },
  {
    title: "Split, or extract?",
    body: <><p>Use this tool when you want several new files. If you want to pick pages by looking at them, or save only a few pages as one PDF, use <Link className={articleLink} href="/tools/pdf-page-organizer">PDF Studio</Link>.</p></>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be split.",
  "Bookmarks, form fields and digital signatures are not kept.",
  "Pictures used on several pages are copied into each new file, so the files can add up to more than the original.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Turn one PDF into several, by page range, in equal parts or page by page." sections={sections} limits={limits}>
      <SplitPdf />
    </PdfToolPage>
  );
}
