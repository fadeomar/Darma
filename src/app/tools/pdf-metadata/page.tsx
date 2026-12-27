import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfMetadata from "./PdfMetadata";

const id = "pdf-metadata";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "What are PDF details?",
    body: <><p>Most programs store information in a PDF that is not on the page: a title, the name of the author, dates and the program used. Anyone who has the file can see it. It is also called metadata.</p></>,
  },
  {
    title: "What removing them does",
    body: <><p>The new file has no title, author, subject, keywords, dates or program name. We also take out the second copy that many programs keep, called XMP, and private notes left by editing programs.</p></>,
  },
  {
    title: "What it does not do",
    body: <><p>It does not hide anything on the pages. Names can still be in the text, comments, form fields, attached files and pictures. Do not rely on this tool alone to make a document anonymous.</p></>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be saved again.",
  "Attached files are counted, but not removed.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="See who made a PDF, when and with what. Change those details or remove them." sections={sections} limits={limits}>
      <PdfMetadata />
    </PdfToolPage>
  );
}
