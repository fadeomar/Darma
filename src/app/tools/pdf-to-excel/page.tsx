import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfToExcel from "./PdfToExcel";

const id = "pdf-to-excel";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to get a table out of a PDF",
    body: <ol><li>Choose a PDF and the pages with tables.</li><li>Choose Find tables and compare the cells with your PDF.</li><li>Correct cells, join split rows and remove what you do not need.</li><li>Download an Excel file or a CSV file.</li></ol>,
  },
  {
    title: "Always check the numbers",
    body: <p>A table in a PDF is only text placed in rows. The tool works out which text belongs together, and it can be wrong when cells are joined or have several lines.</p>,
  },
  {
    title: "Formulas",
    body: <p>A PDF stores results, not formulas. Numbers become numbers in Excel. Everything else is saved as text, so nothing runs by itself.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "Scans have no text to read. Use Read Scanned PDF first.",
  "Colours, borders and joined cells are not kept.",
  "Numbers written as 1.234,56 are saved as text.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Find the tables in a PDF, correct them on screen, then save them as an Excel or CSV file." sections={sections} limits={limits}>
      <PdfToExcel />
    </PdfToolPage>
  );
}
