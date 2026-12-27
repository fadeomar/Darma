import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import TextToPdf from "./TextToPdf";

const id = "text-to-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to turn text into a PDF",
    body: <><ol><li>Type or paste your text, or open a text file.</li><li>Pick the page and text size.</li><li>Choose Make PDF, then download it.</li></ol></>,
  },
  {
    title: "Arabic and mixed text",
    body: <><p>Each line takes its direction from its first letter. Arabic lines start on the right and their letters join as they should. You can mix Arabic, English and numbers.</p></>,
  },
  {
    title: "Real text, not a picture",
    body: <><p>People can select, copy and search the text in the PDF. It does not have headings or tags for screen readers. If that matters, write the document in a word processor and export an accessible PDF from there.</p></>,
  },
];

const limits = [
  "Up to 100,000 characters.",
  "Plain text only. XML, CSV and Markdown files are shown as they are written.",
  "Text files must be UTF-8, which is what most programs use.",
  "Latin and Arabic letters, numbers and common symbols. We tell you about characters we cannot write, such as emoji or Chinese.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Type, paste or open plain text and save it as a PDF. English and Arabic both work." sections={sections} limits={limits}>
      <TextToPdf />
    </PdfToolPage>
  );
}
