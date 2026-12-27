import Link from "next/link";
import { Fragment } from "react";
import { articleLink, PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import ImagesToPdf from "./ImagesToPdf";

const id = "images-to-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "How to turn images into a PDF",
    body: <><ol><li>Choose your images, or drop them on the page.</li><li>Put them in order with the arrow buttons.</li><li>Pick a page size and margin, then choose Make PDF.</li></ol></>,
  },
  {
    title: "Which page size should I choose?",
    body: <><p>Choose A4 or US Letter if someone will print the file. Each page turns to suit its image. Choose the same shape as each image if the PDF will only be read on screen.</p></>,
  },
  {
    title: "Your photos can say where you were",
    body: <><p>Many phones store the place and time inside a photo. We draw each image again, so those details are not in the PDF. Anything you can see in the photo is still there.</p></>,
  },
];

const limits = [
  "Up to 100 images and 50 MB in total.",
  "HEIC photos from iPhones only open in some browsers. If one does not, save it as JPG first.",
  "Photos are saved as good quality JPG. PNG images stay PNG.",
  "The words in a photo stay part of the picture. They cannot be searched or read by a screen reader.",
  <Fragment key="link">If the PDF is too big to send, try <Link className={articleLink} href="/tools/compress-pdf">Compress PDF</Link>.</Fragment>,
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Put photos and scans into one PDF, in the order you choose. Your images stay on your device." sections={sections} limits={limits}>
      <ImagesToPdf />
    </PdfToolPage>
  );
}
