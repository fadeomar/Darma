import Link from "next/link";
import { Fragment } from "react";
import { articleLink, PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfPageNumbers from "./PdfPageNumbers";

const id = "pdf-page-numbers";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to add page numbers",
    body: <><ol><li>Choose a PDF.</li><li>Pick the position, style and first number.</li><li>Choose Add page numbers, then download the new PDF.</li></ol></>,
  },
  {
    title: "Skip the cover",
    body: <><p>Turn on Leave the first page without a number. The second page then gets the first number, so a report with a cover starts at 1 on its first real page.</p></>,
  },
  {
    title: "Pages that are turned",
    body: <><p>Numbers follow the page as you see it, so they are the right way up on sideways and upside-down pages too.</p></>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be numbered.",
  "Numbers are added on top of the page. If a page already has text in that spot, they will overlap. Try another position.",
  <Fragment key="link">Add numbers last. If you reorder pages later in <Link className={articleLink} href="/tools/pdf-page-organizer">PDF Studio</Link>, the numbers move with them.</Fragment>,
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Add page numbers to a PDF. Choose where they go, where they start and which digits to use." sections={sections} limits={limits}>
      <PdfPageNumbers />
    </PdfToolPage>
  );
}
