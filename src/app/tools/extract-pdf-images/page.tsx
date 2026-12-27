import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import ExtractPdfImages from "./ExtractPdfImages";

const id = "extract-pdf-images";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to save the pictures in a PDF",
    body: <ol><li>Choose a PDF.</li><li>Choose whether to leave out very small images.</li><li>Choose Find images, then tick the ones you want.</li><li>Download them one by one or as a ZIP.</li></ol>,
  },
  {
    title: "Original or saved again?",
    body: <p>Many photos are stored as JPG. We copy those exactly. Other kinds are read and saved as PNG, which does not lose quality. Each image says which one it is.</p>,
  },
  {
    title: "This is not the same as PDF to Images",
    body: <p>PDF to Images saves whole pages. Use it for charts and drawings, which are often made of lines and are not stored as pictures.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "Up to 500 images.",
  "Very large images are made smaller, to 16 million pixels.",
  "A picture cut into strips in the PDF comes out as strips.",
  "Check that you have permission to reuse the pictures.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Find the pictures stored inside a PDF and save them, without the rest of the page." sections={sections} limits={limits}>
      <ExtractPdfImages />
    </PdfToolPage>
  );
}
