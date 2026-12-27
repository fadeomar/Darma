import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import PdfOcr from "./PdfOcr";

const id = "pdf-ocr";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to read a scanned PDF",
    body: <ol><li>Choose a PDF and the language on the pages.</li><li>Choose a searchable PDF, or only the text.</li><li>Choose Read the text. Each page takes a few seconds.</li><li>Check the text, correct it if needed, then save it.</li></ol>,
  },
  {
    title: "What is a searchable PDF?",
    body: <p>It looks the same as your scan. Behind the picture there is text, so you can search it, select it and copy it.</p>,
  },
  {
    title: "How good is it?",
    body: <p>Clear, printed text usually works well. Faded pages, unusual fonts, tables and handwriting often do not. Always check names, dates and amounts.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "Up to 50 pages each time.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "English and Arabic only. Arabic with vowel marks is less reliable.",
  "Corrections you type are saved with the text, not in the searchable PDF.",
  "It does not add headings or reading order, so it does not make a scan fully accessible.",
];

const faqs = [
  { question: "What is downloaded?", answer: "The first time, your browser downloads the reading software from this site, 4 to 7 MB. Your pages are never sent anywhere." },
  { question: "Some pages were not read. Why?", answer: "Pages that already have text are left alone, so the text is not there twice. Tick the box to read them again." },
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Read the text in a scan, in English or Arabic. Save a PDF you can search, or copy the text." sections={sections} limits={limits} faqs={faqs}>
      <PdfOcr />
    </PdfToolPage>
  );
}
