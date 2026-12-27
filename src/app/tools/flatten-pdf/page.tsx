import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import FlattenPdf from "./FlattenPdf";

const id = "flatten-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to flatten a PDF",
    body: <ol><li>Choose a PDF. We count its form fields and comments.</li><li>Choose what to flatten and tick the box to confirm.</li><li>Choose Flatten PDF, then download the new copy.</li></ol>,
  },
  {
    title: "What stays as it was",
    body: <p>Links keep working. Attached files stay attached. Comments that have no picture stored in the file are left alone, and we tell you how many.</p>,
  },
  {
    title: "Flattening is not protection",
    body: <p>It stops simple edits. Someone with a PDF editor can still change the page. To control who opens a file, use Protect PDF.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "This cannot be undone in the new file. Keep your original.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Turn form answers and comments into part of the page, so they cannot be edited by accident." sections={sections} limits={limits}>
      <FlattenPdf />
    </PdfToolPage>
  );
}
