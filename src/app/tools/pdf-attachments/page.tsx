import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfAttachments from "./PdfAttachments";

const id = "pdf-attachments";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to work with attachments",
    body: <ol><li>Choose a PDF. We list the files attached to it.</li><li>Download the ones you need, or choose Remove.</li><li>Choose Attach a file to add your own.</li><li>Choose Save PDF with these changes, then download.</li></ol>,
  },
  {
    title: "Be careful with attached files",
    body: <p>A PDF can carry a harmful file. Only open an attachment if you expected it, and you trust the person who sent it.</p>,
  },
  {
    title: "After removing files",
    body: <p>We open the new PDF and check its list of attachments. Files pinned to a page as a comment are not in that list.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "Attachments up to 100 MB in total. You can add up to 50 MB.",
  "Many PDF readers on phones do not show attachments.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="A PDF can carry other files inside it. See what is there, save it, remove it or add your own." sections={sections} limits={limits}>
      <PdfAttachments />
    </PdfToolPage>
  );
}
