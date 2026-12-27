import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import CropPdf from "./CropPdf";

const id = "crop-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to crop a PDF",
    body: <ol><li>Choose a PDF.</li><li>Drag the box to the part you want to keep, or type how much to cut from each side.</li><li>Choose all pages, this page or a list of pages.</li><li>Choose Crop pages, then download.</li></ol>,
  },
  {
    title: "Cropping hides, it does not delete",
    body: <p>The parts you crop are hidden, but they stay in the file. Someone with a PDF editor can bring them back. <strong>Do not use this to hide private information.</strong></p>,
  },
  {
    title: "Pages with different sizes",
    body: <p>The same amount is cut from each side of every page. Pages that are too small are left as they were, and we tell you which ones.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "The file does not get smaller, because the hidden parts are still in it.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Trim the edges of PDF pages. Drag a box, or type how much to cut from each side." sections={sections} limits={limits}>
      <CropPdf />
    </PdfToolPage>
  );
}
