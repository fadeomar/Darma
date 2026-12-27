import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import HtmlToPdf from "./HtmlToPdf";

const id = "html-to-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to turn HTML into a PDF",
    body: <ol><li>Paste your code or open an HTML file.</li><li>Choose the page size, direction and margin, and check the preview.</li><li>Choose Print or save as PDF.</li><li>In the print window, choose Save as PDF. On an iPhone, pinch out on the preview and share it.</li></ol>,
  },
  {
    title: "Why there is no box for a web address",
    body: <p>Browsers do not let one site read another. Open the page yourself and use your browser&apos;s own Print, or save the page and open the file here.</p>,
  },
  {
    title: "How it stays safe",
    body: <p>Scripts, forms and anything that would load from the internet are removed. The preview has no access to this site or to your files.</p>,
  },
];

const limits = [
  "HTML files up to 4 MB.",
  "Pictures and fonts must be stored inside the file. Others are left out.",
  "Page breaks are made by your browser, so they can differ between browsers.",
  "In some browsers, Arabic text looks right but copies in the wrong order.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description={"Paste HTML or open a file, check the preview, then save it as a PDF from your browser's print window."} sections={sections} limits={limits}>
      <HtmlToPdf />
    </PdfToolPage>
  );
}
