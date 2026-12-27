import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfToWord from "./PdfToWord";

const id = "pdf-to-word";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to get PDF text into Word",
    body: <ol><li>Choose a PDF, and the pages you need.</li><li>Choose Get the text and check it. Lines that start with # become headings.</li><li>Choose Download Word file.</li></ol>,
  },
  {
    title: "What it keeps",
    body: <p>Words, paragraphs and headings, in the right direction for English and Arabic. It does not keep pictures, tables, columns or the design.</p>,
  },
  {
    title: "Pages with columns",
    body: <p>The text can come out in the wrong order. We warn you when a page looks like that.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "Scans have no text. Use Read Scanned PDF first.",
  "Bold, italic, colours and fonts are not kept.",
  "Headings are found by their size, so some may be missed.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Move the words of a PDF into a Word file. You can check and correct them first." sections={sections} limits={limits}>
      <PdfToWord />
    </PdfToolPage>
  );
}
