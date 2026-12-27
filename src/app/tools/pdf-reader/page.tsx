import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfReader from "./PdfReader";

const id = "pdf-reader";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to use the reader",
    body: <ol><li>Choose a PDF.</li><li>Use the arrows, or type a page number.</li><li>Open Search to find words, or Contents to jump to a chapter.</li><li>Use Fit width on a phone, and zoom in for small text.</li></ol>,
  },
  {
    title: "Keyboard keys",
    body: <p>Page Up, Page Down and the left and right arrows change the page. Home and End go to the first and last page. Plus and minus zoom. Ctrl+F or Cmd+F searches.</p>,
  },
  {
    title: "Search in Arabic",
    body: <p>Vowel marks and different forms of alef are ignored, so you find a word however it was typed.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs with a password must be unlocked first.",
  "A scan has no text to search.",
  "Forms can be read but not filled here. Video, sound and 3D are not shown.",
  "Links inside pages do not open. Web addresses in the contents list are shown in full.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Read a PDF without uploading it. Search it, use its contents list and zoom in." sections={sections} limits={limits}>
      <PdfReader />
    </PdfToolPage>
  );
}
