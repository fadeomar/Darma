import Link from "next/link";
import { articleLink, PdfToolPage, pdfToolMetadata } from "@/features/pdf/ui/PdfToolPage";
import CompressPdf from "./CompressPdf";

const id = "compress-pdf";
export const generateMetadata = () => pdfToolMetadata(id);

const sections = [
  {
    title: "What makes a PDF smaller?",
    body: <><p>Photos and scans usually take up most of the space. This tool lowers their resolution and saves them again as JPG. It does not change text, lines or page layout.</p></>,
  },
  {
    title: "Which setting should I use?",
    body: <><ul><li>Smallest file keeps about 110 dots per inch. Check that small print in scans is still clear.</li><li>Balanced keeps about 150. This suits most files.</li><li>Best quality keeps about 220, for prints.</li></ul></>,
  },
  {
    title: "Why did my file not get smaller?",
    body: <><p>A PDF made of text has little to save, and so does one that was compressed before. We tell you when this happens instead of giving you a file that is no better. You could send part of it with <Link className={articleLink} href="/tools/split-pdf">Split PDF</Link>.</p></>,
  },
];

const limits = [
  "One PDF at a time, up to 50 MB and 300 pages.",
  "PDFs that need a password, or that limit changes, cannot be compressed.",
  "Black and white fax scans and some unusual pictures are left as they are.",
  "The preview shows page 1. Check important pages in the new file before you delete the original.",
  "A digital signature in the file will no longer be valid.",
];

export default function Page() {
  return (
    <PdfToolPage id={id} description="Make scans and PDFs with photos smaller. Compare before you download." sections={sections} limits={limits}>
      <CompressPdf />
    </PdfToolPage>
  );
}
