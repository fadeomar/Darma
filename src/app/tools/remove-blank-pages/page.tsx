import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import RemoveBlankPages from "./RemoveBlankPages";

const id = "remove-blank-pages";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to remove blank pages",
    body: <ol><li>Choose a PDF. We look for pages with almost nothing on them.</li><li>Look at each page we found. Change what counts as blank if you need to.</li><li>Choose the pages to remove. Nothing is chosen for you.</li><li>Choose Remove, then download.</li></ol>,
  },
  {
    title: "Look before you remove",
    body: <p>A page can look blank and still matter. Check for faint pencil, a stamp or a signature.</p>,
  },
  {
    title: "Pages with hidden content",
    body: <p>A page can have comments, hidden text or white text that you cannot see. If the file came from someone else, keep the original.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "Bookmarks and form fields are not kept.",
  "A page with only a coloured background counts as blank.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Find pages that look blank, check each one, then remove the ones you choose." sections={sections} limits={limits}>
      <RemoveBlankPages />
    </PdfToolPage>
  );
}
