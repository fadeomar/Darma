import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import ComparePdf from "./ComparePdf";

const id = "compare-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to compare two PDFs",
    body: <ol><li>Choose the older PDF, then the newer one.</li><li>Choose Compare.</li><li>Look through the marked pages and the list of words.</li><li>Download the list if you want to keep it.</li></ol>,
  },
  {
    title: "How to read the result",
    body: <p>Red boxes show areas that look different. Under the pages, removed words are crossed out and added words are underlined.</p>,
  },
  {
    title: "What it cannot tell you",
    body: <p>It finds differences, not what they mean. It can miss very small changes, and it can mark things that only moved. <strong>For a contract or legal document, read both versions.</strong></p>,
  },
];

const limits = [
  "Two PDFs, each up to 50 MB and 300 pages.",
  "Pages are compared by number. If a page was added in the middle, every page after it looks different.",
  "Scans can be compared by look, but not by words.",
  "PDFs with a password must be unlocked first.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Put two versions side by side. Changed areas are marked, and changed words are listed." sections={sections} limits={limits}>
      <ComparePdf />
    </PdfToolPage>
  );
}
