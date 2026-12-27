import { PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import ImageToText from "./ImageToText";

const id = "image-to-text";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to get text from an image",
    body: <ol><li>Choose one or more images.</li><li>Turn any that are sideways, and choose the language.</li><li>Choose Read the text.</li><li>Correct the text, then copy it or save it as a TXT file.</li></ol>,
  },
  {
    title: "Taking a good photo",
    body: <p>Hold the phone flat above the page. Use even light, avoid shadows and fill the picture with the page.</p>,
  },
  {
    title: "If the result is poor",
    body: <p>Try <strong>Make faint text darker first</strong>, or take a closer photo. Handwriting usually does not work.</p>,
  },
];

const limits = [
  "Up to 20 images and 50 MB together.",
  "English and Arabic only.",
  "Columns and tables may come out in the wrong order.",
  "iPhone photos in HEIC format work only in browsers that can open them, such as Safari.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Turn a photo or screenshot into text you can edit and copy, in English or Arabic." sections={sections} limits={limits}>
      <ImageToText />
    </PdfToolPage>
  );
}
