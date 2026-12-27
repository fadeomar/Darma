import Link from "next/link";
import { articleLink, PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfToText from "./PdfToText";

const id = "pdf-to-text";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to get text from a PDF",
    body: <><ol><li>Choose a PDF.</li><li>Enter pages, or leave it empty for all of them.</li><li>Choose Get the text, then copy it or download a TXT file.</li></ol></>,
  },
  {
    title: "Why is there no text?",
    body: <><p>A scan is a picture of a page, so there is no text to take out. We tell you which pages are empty. Reading words from pictures is not available yet.</p></>,
  },
  {
    title: "Check the order",
    body: <><p>A PDF stores where words go, not always the order to read them. Columns, tables and side notes can come out mixed. Arabic next to numbers or English may need small fixes. To tidy line breaks, use <Link className={articleLink} href="/tools/text-cleaner">Text Cleaner</Link>.</p></>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password cannot be opened.",
  "Bold text, headings, tables and pictures are not kept.",
  "A few PDFs use fonts that hide the real letters. Their text comes out wrong in any program.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Copy the text of a PDF, or save it as a plain text file." sections={sections} limits={limits}>
      <PdfToText />
    </PdfToolPage>
  );
}
