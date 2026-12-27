import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import WordToPdf from "./WordToPdf";

const id = "word-to-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to make a PDF from a Word file",
    body: <ol><li>Choose a .docx file. We list anything that will be left out.</li><li>Choose the page size and text size.</li><li>Choose Make PDF, then download.</li></ol>,
  },
  {
    title: "When to use something else",
    body: <p>This tool uses its own layout and font. If the design matters, use Save as PDF or Export in Word, Google Docs, Pages or LibreOffice. They keep the exact look.</p>,
  },
  {
    title: "What it keeps",
    body: <p>Text, headings, numbered and bulleted lists, simple tables and pictures. The text can be selected and searched, in English and Arabic.</p>,
  },
];

const limits = [
  "One .docx file, up to 25 MB. Older .doc files must be saved as .docx first.",
  "Bold, italic, colours, columns, headers, footers, footnotes, charts and text boxes are not kept.",
  "Page breaks will not match Word.",
  "Latin and Arabic letters only. Emoji cannot be written.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Make a simple, readable PDF from a Word file when you do not have Word. The layout will be different." sections={sections} limits={limits}>
      <WordToPdf />
    </PdfToolPage>
  );
}
