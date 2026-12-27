import { notFound } from "next/navigation";
import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import RedactPdf from "./RedactPdf";

const id = "redact-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to redact a PDF",
    body: <ol><li>Choose a PDF and drag over each private part.</li><li>Check every page, then tick the box.</li><li>Choose Remove for good. We remove the content and search the new file.</li><li>Open the new file and check it yourself before you share it.</li></ol>,
  },
  {
    title: "What is removed",
    body: <p>Text and picture parts under your marks, plus document details, comments, form fields, links, bookmarks, attachments, scripts and earlier versions.</p>,
  },
  {
    title: "What to check yourself",
    body: <p>The same information may be on other pages, in the file name, or clear from the words around it.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "Files with layers are turned into pictures, because layers can hide text.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  // Stays closed on the live site until someone outside the team has checked it. See the status document.
  if (process.env.NODE_ENV === "production" && process.env.PDF_REDACTION_REVIEW !== "1") notFound();
  return (
    <PdfToolPage id={id} description="Remove private words and pictures from a PDF. They are taken out of the file, not only covered." sections={sections} limits={limits}>
      <RedactPdf />
    </PdfToolPage>
  );
}
