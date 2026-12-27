import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import ProtectPdf from "./ProtectPdf";

const id = "protect-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to add a password",
    body: <ol><li>Choose a PDF.</li><li>Type a password twice.</li><li>Choose Protect PDF and download the new file.</li><li>Open it once to check that the password works.</li></ol>,
  },
  {
    title: "Choosing a password",
    body: <p>A few unrelated words are easier to remember and harder to guess than one short word. Do not use a password you use for an account.</p>,
  },
  {
    title: "Sending it safely",
    body: <p>Send the password in a different way from the file. For example, email the file and say the password by phone.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  <span key="important"><strong>A lost password cannot be recovered.</strong> Keep a copy without a password somewhere safe.</span>,
  "Very old PDF readers, from before 2010, may not open the file.",
  "Anyone who has the password can copy, print and share the content.",
  "A digital signature in the file will no longer be valid.",
];

const faqs = [
  { question: "Do you store my password?", answer: "No. It stays in this page while the file is made, then it is cleared. It is not saved or sent." },
  { question: "Can I stop people printing or copying?", answer: "Not reliably. Those settings exist in PDFs, but many programs ignore them, so we do not offer them." },
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Add a password, so only people who know it can open the PDF." sections={sections} limits={limits} faqs={faqs}>
      <ProtectPdf />
    </PdfToolPage>
  );
}
