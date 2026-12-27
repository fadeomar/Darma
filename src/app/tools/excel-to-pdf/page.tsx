import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import ExcelToPdf from "./ExcelToPdf";

const id = "excel-to-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to turn a sheet into a PDF",
    body: <ol><li>Choose an .xlsx file and the sheet.</li><li>Choose the page size and direction. Sideways suits wide tables.</li><li>Choose how many rows to repeat at the top of each page.</li><li>Choose Make PDF, then download.</li></ol>,
  },
  {
    title: "How wide tables are handled",
    body: <p>Columns share the width of the page. If there is not enough room, the text gets smaller and long text goes onto more lines. Nothing is cut off.</p>,
  },
  {
    title: "What it shows",
    body: <p>Numbers, dates and money look the way they do in the sheet. Formulas show their last saved result. Macros never run.</p>,
  },
];

const limits = [
  "One .xlsx file, up to 25 MB and 60,000 filled cells. Older .xls files must be saved as .xlsx first.",
  "Colours, borders, joined cells, charts and pictures are not kept.",
  "Unusual number formats may show the plain number.",
  "Hidden rows and columns are left out.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Turn one sheet into a clear table. Every column fits on the page and the headings repeat." sections={sections} limits={limits}>
      <ExcelToPdf />
    </PdfToolPage>
  );
}
