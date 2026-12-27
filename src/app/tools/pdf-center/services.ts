/** Every PDF service that works today. `words` are other things people may type. */
export type PdfService = { title: string; description: string; tool: string; words: string };

const STUDIO = "pdf-page-organizer";

export const PDF_GROUPS: ReadonlyArray<{ title: string; services: PdfService[] }> = [
  {
    title: "Organise pages",
    services: [
      { title: "Merge PDFs", description: "Join several PDFs into one.", tool: STUDIO, words: "combine join add together" },
      { title: "Split PDF", description: "Turn one PDF into several.", tool: "split-pdf", words: "separate divide cut" },
      { title: "Reorder pages", description: "Put pages in the right order.", tool: STUDIO, words: "organise organize arrange move sort" },
      { title: "Rotate pages", description: "Turn pages that are sideways or upside down.", tool: STUDIO, words: "turn sideways" },
      { title: "Remove pages", description: "Take out pages you do not need.", tool: STUDIO, words: "delete blank" },
      { title: "Extract pages", description: "Save only the pages you pick.", tool: STUDIO, words: "save select keep" },
      { title: "Pages per sheet and booklet", description: "Print 2, 4 or 9 pages on a side, or fold a booklet.", tool: "pdf-n-up", words: "n-up print paper fold leaflet" },
    ],
  },
  {
    title: "Edit and sign",
    services: [
      { title: "Sign a PDF", description: "Draw, type or add a picture of your signature.", tool: STUDIO, words: "signature contract" },
      { title: "Add text", description: "Write on a page, in English or Arabic.", tool: STUDIO, words: "type write fill edit note date" },
      { title: "Highlight", description: "Mark the important parts of a page.", tool: STUDIO, words: "annotate mark colour color" },
      { title: "Page numbers", description: "Number the pages, with Western or Arabic digits.", tool: "pdf-page-numbers", words: "numbering footer pagination" },
      { title: "Watermark", description: "Put words such as Draft across the pages.", tool: "watermark-pdf", words: "stamp confidential draft" },
    ],
  },
  {
    title: "Convert",
    services: [
      { title: "PDF to images", description: "Save pages as JPG or PNG.", tool: "pdf-to-images", words: "jpg jpeg png picture photo zip" },
      { title: "Images to PDF", description: "Put photos and scans into one PDF.", tool: "images-to-pdf", words: "jpg jpeg png picture photo scan" },
      { title: "PDF to text", description: "Copy the text or save it as a TXT file.", tool: "pdf-to-text", words: "txt extract copy word" },
      { title: "Text to PDF", description: "Turn plain text into a PDF, in English or Arabic.", tool: "text-to-pdf", words: "txt notes write xml" },
    ],
  },
  {
    title: "Size and privacy",
    services: [
      { title: "Compress PDF", description: "Make scans and photo-heavy PDFs smaller.", tool: "compress-pdf", words: "reduce shrink smaller size email" },
      { title: "PDF details", description: "See, change or remove the author, title and dates.", tool: "pdf-metadata", words: "metadata properties info author private hidden" },
    ],
  },
];

export function findServices(query: string) {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word && word !== "pdf");
  return PDF_GROUPS
    .map((group) => ({ ...group, services: group.services.filter((service) => {
      const text = `${service.title} ${service.description} ${service.words} ${group.title}`.toLowerCase();
      return words.every((word) => text.includes(word));
    }) }))
    .filter((group) => group.services.length);
}
