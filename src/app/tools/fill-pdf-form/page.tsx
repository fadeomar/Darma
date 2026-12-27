import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import FillPdfForm from "./FillPdfForm";

const id = "fill-pdf-form";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to fill in a PDF form",
    body: <ol><li>Choose your form. The questions appear as a list, next to the page.</li><li>Type your answers. The page moves to the question you are on.</li><li>Choose Save filled PDF, download it and look through it.</li></ol>,
  },
  {
    title: "Keep it editable, or lock it",
    body: <p>Leave the box empty if you or someone else may change the answers later. Tick <strong>Make the answers part of the page</strong> before you send a final version.</p>,
  },
  {
    title: "If no fields are found",
    body: <p>The file may be a picture of a form. Use Add text in PDF Studio to write on it.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "Automatic sums and checks in the form do not run. Fill in totals yourself.",
  "Forms made only for Adobe programs (XFA) cannot be filled here.",
  "Digital signature boxes cannot be signed here.",
];

const faqs = [
  { question: "Are my answers saved?", answer: "No. They stay in this tab until you download the PDF. We warn you before you leave if you have answers you have not saved." },
  { question: "Why does the page not show my answers?", answer: "The page beside the questions is the original form. Your answers appear in the file you download." },
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Answer the questions in an interactive PDF form, in English or Arabic, then save your copy." sections={sections} limits={limits} faqs={faqs}>
      <FillPdfForm />
    </PdfToolPage>
  );
}
