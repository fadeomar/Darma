import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import WatermarkPdf from "./WatermarkPdf";

const id = "watermark-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to add a watermark",
    body: <><ol><li>Choose a PDF.</li><li>Type the words, in English, Arabic or both. Or choose a picture, such as a logo.</li><li>Pick how it looks and which pages it goes on, then choose Add watermark.</li></ol></>,
  },
  {
    title: "What a watermark can and cannot do",
    body: <><p>It tells people the status of a document. It does not protect it. Someone with a PDF editor can take it off, and the text underneath can still be copied.</p></>,
  },
  {
    title: "Keep the page easy to read",
    body: <><p>Use Light or Medium when people need to read the text. A strong watermark makes reading harder, most of all for people with low vision.</p></>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "Text up to 60 characters, or one picture up to 20 MB.",
  "The preview is for pictures. Text is placed when you add it.",
  "Latin and Arabic letters, numbers and common symbols. Emoji cannot be written.",
  "PDFs that need a password, or that limit changes, cannot be marked.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Put words such as Draft, or a picture such as a logo, on the pages of a PDF." sections={sections} limits={limits}>
      <WatermarkPdf />
    </PdfToolPage>
  );
}
