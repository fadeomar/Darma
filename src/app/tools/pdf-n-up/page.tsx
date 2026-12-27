import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfNUp from "./PdfNUp";

const id = "pdf-n-up";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to put several pages on a sheet",
    body: <><ol><li>Choose a PDF.</li><li>Pick 2, 4 or 9 pages, the paper size and the reading direction.</li><li>Choose Arrange pages, then download and print the new PDF at actual size.</li></ol></>,
  },
  {
    title: "How to print a booklet",
    body: <><ol><li>Choose Booklet. The pages will look out of order on screen. That is right.</li><li>Print on both sides and choose flip on short edge.</li><li>Fold the stack in half and staple the fold.</li></ol><p>A booklet uses four pages for each sheet of paper, so there may be blank pages at the end. Printers differ, so test a few pages first.</p></>,
  },
  {
    title: "How to make a contact sheet",
    body: <><p>Choose Contact sheet to see many pages at once, with their numbers. Set how many go across and down, and choose pages if you do not need them all.</p></>,
  },
  {
    title: "Arabic documents",
    body: <><p>Choose right to left. Pages then run from the right of the sheet, and a booklet opens from the right.</p></>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be arranged.",
  "Links, form fields and bookmarks are not kept.",
  "Nine pages on a side makes text very small. Four is easier to read.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Save paper with 2, 4 or 9 pages on each side, make a booklet to fold, or print a contact sheet." sections={sections} limits={limits}>
      <PdfNUp />
    </PdfToolPage>
  );
}
