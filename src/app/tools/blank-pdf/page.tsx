import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import BlankPdf from "./BlankPdf";

const id = "blank-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to make a blank PDF",
    body: <ol><li>Choose the page size, direction and number of pages.</li><li>Choose a pattern and a page colour.</li><li>Choose Make PDF, then download.</li></ol>,
  },
  {
    title: "Printing at the right size",
    body: <p>In the print window, choose Actual size or 100%. Otherwise the space between lines changes.</p>,
  },
  {
    title: "Adding blank pages to a document",
    body: <p>Make the blank pages here, then open both files in PDF Studio and move the pages where you need them.</p>,
  },
];

const limits = [
  "Up to 300 pages.",
  "Sizes from 20 mm to 5 metres.",
  "Most printers cannot print to the very edge of the paper.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Make empty pages in any size, plain or with lines, squares or dots." sections={sections} limits={limits}>
      <BlankPdf />
    </PdfToolPage>
  );
}
