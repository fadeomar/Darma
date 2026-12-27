import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import GrayscalePdf from "./GrayscalePdf";

const id = "grayscale-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to make a PDF greyscale",
    body: <ol><li>Choose a PDF. The picture shows how page 1 will look.</li><li>Choose pages, or leave the box empty for all of them.</li><li>Choose Make greyscale. We check each page, then you can download.</li></ol>,
  },
  {
    title: "How it works",
    body: <p>The tool changes the colours themselves, so text stays as text. It does not turn pages into pictures.</p>,
  },
  {
    title: "Do not rely on colour alone",
    body: <p>If a chart is hard to read in grey, it is also hard for people who are colour blind. Add labels or patterns.</p>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be used. Unlock them first if you have the password.",
  "A few rare colour types cannot be changed. We tell you which pages still have colour.",
  "The file size stays about the same.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Change every colour to grey. Text can still be selected and pictures stay sharp." sections={sections} limits={limits}>
      <GrayscalePdf />
    </PdfToolPage>
  );
}
