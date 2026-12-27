import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import UnlockPdf from "./UnlockPdf";

const id = "unlock-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to remove a password",
    body: <ol><li>Choose the PDF.</li><li>Type its password.</li><li>Choose Unlock PDF and download the new copy.</li></ol>,
  },
  {
    title: "What this tool will not do",
    body: <p>It does not guess, reset or get around passwords. If the owner limited printing or changes, you need the owner&apos;s password too.</p>,
  },
  {
    title: "Only unlock files you may use",
    body: <p>Make sure you have the right to make a copy without a password, and keep that copy somewhere safe.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB.",
  "Files protected with a certificate or by a company system cannot be opened.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Save a copy without a password. You need to know the password." sections={sections} limits={limits}>
      <UnlockPdf />
    </PdfToolPage>
  );
}
