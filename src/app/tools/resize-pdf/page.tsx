import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import ResizePdf from "./ResizePdf";

const id = "resize-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to change the page size",
    body: <ol><li>Choose a PDF. You will see the sizes it has now.</li><li>Choose a paper size, or type your own in millimetres.</li><li>Choose the direction and any extra margin.</li><li>Choose Resize pages, then download.</li></ol>,
  },
  {
    title: "What happens to the content",
    body: <p>Each page is made larger or smaller to fit, then centred. If the shape of the paper is different, there is some white space on two sides. Text stays as text.</p>,
  },
  {
    title: "This changes the paper, not the file size",
    body: <p>To make a file smaller for email, use Compress PDF.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "Text inside form fields may keep its old size. Flatten the form first if that matters.",
  "Bookmarks still open the right page, but may land at a different height.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Change the page size, for example from US Letter to A4. The content is scaled to fit and is never stretched." sections={sections} limits={limits}>
      <ResizePdf />
    </PdfToolPage>
  );
}
