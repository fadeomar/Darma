import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfFormBuilder from "./PdfFormBuilder";

const id = "pdf-form-builder";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to make a form",
    body: <ol><li>Choose the PDF that has your questions on it.</li><li>Choose a kind of field, then tap the page where it should go.</li><li>Give each field a name and write the question for people who use a screen reader.</li><li>Choose Make form, download it and try every field.</li></ol>,
  },
  {
    title: "Questions with one answer",
    body: <p>Add a radio button for each answer and give them all the same question name. People can then choose only one.</p>,
  },
  {
    title: "Think about who will fill it in",
    body: <p>Some people cannot use a PDF form on a phone or with a screen reader. Offer another way to answer, such as an email or a web form.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "Up to 200 new fields.",
  "No sums, automatic checks or digital signature boxes.",
  "People need a PDF reader that supports forms. Some phone apps do not.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Add text boxes, tick boxes and radio buttons to a PDF, so people can fill it in on screen." sections={sections} limits={limits}>
      <PdfFormBuilder />
    </PdfToolPage>
  );
}
