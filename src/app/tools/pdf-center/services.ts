/** Every PDF service that works today. `words` are other things people may type. */
export type PdfService = {
  title: string;
  description: string;
  tool: string;
  words: string;
  icon: PdfIcon;
  /** The task PDF Studio should start with. */
  task?: "merge" | "sign" | "extract" | "reorder" | "remove" | "rotate" | "text" | "highlight" | "image" | "draw" | "duplicate";
};
export type PdfIcon =
  | "merge" | "split" | "order" | "rotate" | "remove" | "extract" | "duplicate" | "sheets" | "crop" | "resize" | "blank" | "new-page"
  | "text" | "image" | "draw" | "highlight" | "numbers" | "stamp" | "sign" | "form" | "build" | "flatten"
  | "to-image" | "to-text" | "to-word" | "to-excel" | "pictures" | "from-image" | "from-text" | "from-word" | "from-excel" | "from-html"
  | "smaller" | "grey" | "scan" | "photo" | "lock" | "unlock" | "details" | "clip" | "compare" | "read";

const STUDIO = "pdf-page-organizer";

export const PDF_GROUPS: ReadonlyArray<{ title: string; services: PdfService[] }> = [
  {
    title: "Organise pages",
    services: [
      { title: "Merge PDFs", description: "Join several PDFs into one.", tool: STUDIO, task: "merge", icon: "merge", words: "combine join add together" },
      { title: "Split PDF", description: "Turn one PDF into several.", tool: "split-pdf", icon: "split", words: "separate divide cut" },
      { title: "Reorder pages", description: "Put pages in the right order, or reverse them.", tool: STUDIO, task: "reorder", icon: "order", words: "organise organize arrange move sort reverse backwards" },
      { title: "Rotate pages", description: "Turn pages that are sideways or upside down.", tool: STUDIO, task: "rotate", icon: "rotate", words: "turn sideways" },
      { title: "Remove pages", description: "Take out pages you do not need.", tool: STUDIO, task: "remove", icon: "remove", words: "delete odd even" },
      { title: "Extract pages", description: "Save only the pages you pick.", tool: STUDIO, task: "extract", icon: "extract", words: "save select keep odd even" },
      { title: "Duplicate pages", description: "Repeat a page, such as a blank form.", tool: STUDIO, task: "duplicate", icon: "duplicate", words: "copy repeat" },
      { title: "Remove blank pages", description: "Find empty pages and choose which to take out.", tool: "remove-blank-pages", icon: "blank", words: "delete empty white scan" },
      { title: "Crop PDF", description: "Trim the edges of pages.", tool: "crop-pdf", icon: "crop", words: "trim margins cut border edges" },
      { title: "Resize pages", description: "Change pages to A4, Letter or another size.", tool: "resize-pdf", icon: "resize", words: "paper size a3 a5 scale dimensions" },
      { title: "Pages per sheet and booklet", description: "Print several pages on a side, fold a booklet or make a contact sheet.", tool: "pdf-n-up", icon: "sheets", words: "n-up print paper fold leaflet thumbnails overview" },
      { title: "Blank PDF maker", description: "Make plain, lined, squared or dotted pages.", tool: "blank-pdf", icon: "new-page", words: "empty create new notebook graph grid" },
    ],
  },
  {
    title: "Edit a page",
    services: [
      { title: "Add text", description: "Write on a page, in English or Arabic.", tool: STUDIO, task: "text", icon: "text", words: "type write edit note date" },
      { title: "Add an image", description: "Put a logo, photo or stamp on a page.", tool: STUDIO, task: "image", icon: "image", words: "picture insert logo photo" },
      { title: "Draw", description: "Use a pen, or add lines, arrows and boxes.", tool: STUDIO, task: "draw", icon: "draw", words: "annotate pen freehand shapes arrow circle rectangle" },
      { title: "Highlight", description: "Mark the important parts of a page.", tool: STUDIO, task: "highlight", icon: "highlight", words: "annotate mark colour color" },
      { title: "Page numbers", description: "Number the pages, with Western or Arabic digits.", tool: "pdf-page-numbers", icon: "numbers", words: "numbering footer pagination" },
      { title: "Watermark", description: "Put words such as Draft, or a logo, across the pages.", tool: "watermark-pdf", icon: "stamp", words: "stamp confidential draft logo picture" },
    ],
  },
  {
    title: "Sign and fill in forms",
    services: [
      { title: "Sign a PDF", description: "Draw, type or add a picture of your signature.", tool: STUDIO, task: "sign", icon: "sign", words: "signature contract" },
      { title: "Fill in a form", description: "Answer an interactive PDF form and save it.", tool: "fill-pdf-form", icon: "form", words: "complete application fields answer" },
      { title: "Make a form", description: "Add boxes that people can fill in.", tool: "pdf-form-builder", icon: "build", words: "create fillable builder fields checkbox" },
      { title: "Flatten PDF", description: "Make answers and comments part of the page.", tool: "flatten-pdf", icon: "flatten", words: "lock form comments annotations final" },
    ],
  },
  {
    title: "Convert from PDF",
    services: [
      { title: "PDF to images", description: "Save pages as JPG, PNG or WebP.", tool: "pdf-to-images", icon: "to-image", words: "jpg jpeg png webp picture photo zip" },
      { title: "PDF to text", description: "Copy the text or save it as a TXT file.", tool: "pdf-to-text", icon: "to-text", words: "txt extract copy" },
      { title: "PDF text to Word", description: "Move the words into a Word file you can edit.", tool: "pdf-to-word", icon: "to-word", words: "docx doc convert editable" },
      { title: "PDF tables to Excel", description: "Find tables, correct them and save them.", tool: "pdf-to-excel", icon: "to-excel", words: "xlsx csv spreadsheet table data" },
      { title: "Extract images", description: "Save the photos stored inside a PDF.", tool: "extract-pdf-images", icon: "pictures", words: "jpg png pictures photos logo embedded" },
    ],
  },
  {
    title: "Convert to PDF",
    services: [
      { title: "Images to PDF", description: "Put photos and scans into one PDF.", tool: "images-to-pdf", icon: "from-image", words: "jpg jpeg png picture photo scan" },
      { title: "Text to PDF", description: "Turn plain text into a PDF, in English or Arabic.", tool: "text-to-pdf", icon: "from-text", words: "txt notes write xml" },
      { title: "Word text to PDF", description: "Make a simple PDF from a Word file.", tool: "word-to-pdf", icon: "from-word", words: "docx doc document" },
      { title: "Excel table to PDF", description: "Turn a sheet into a clear table.", tool: "excel-to-pdf", icon: "from-excel", words: "xlsx spreadsheet sheet" },
      { title: "HTML to PDF", description: "Preview HTML safely and save it as a PDF.", tool: "html-to-pdf", icon: "from-html", words: "web page code print website" },
    ],
  },
  {
    title: "Scans and size",
    services: [
      { title: "Read a scanned PDF", description: "Make scans searchable and copy their text.", tool: "pdf-ocr", icon: "scan", words: "ocr searchable recognise recognize text arabic" },
      { title: "Image to text", description: "Get the words out of a photo or screenshot.", tool: "image-to-text", icon: "photo", words: "ocr jpg png photo picture arabic" },
      { title: "Compress PDF", description: "Make scans and photo-heavy PDFs smaller.", tool: "compress-pdf", icon: "smaller", words: "reduce shrink smaller size email" },
      { title: "Greyscale PDF", description: "Take out the colour and keep the text.", tool: "grayscale-pdf", icon: "grey", words: "black white grayscale gray colour color ink print" },
    ],
  },
  {
    title: "Security and privacy",
    services: [
      { title: "Protect PDF", description: "Add a password.", tool: "protect-pdf", icon: "lock", words: "encrypt lock secure private" },
      { title: "Unlock PDF", description: "Save a copy without a password you know.", tool: "unlock-pdf", icon: "unlock", words: "remove password decrypt open" },
      { title: "PDF details", description: "See, change or remove the author, title and dates.", tool: "pdf-metadata", icon: "details", words: "metadata properties info author private hidden" },
      { title: "Attachments", description: "See, save, add or remove files inside a PDF.", tool: "pdf-attachments", icon: "clip", words: "attached embedded files invoice hidden" },
    ],
  },
  {
    title: "Read and compare",
    services: [
      { title: "PDF reader", description: "Read and search a PDF without uploading it.", tool: "pdf-reader", icon: "read", words: "open view viewer bookmarks contents outline search find" },
      { title: "Compare PDFs", description: "See what changed between two versions.", tool: "compare-pdf", icon: "compare", words: "difference diff versions changes" },
    ],
  },
];

export const serviceHref = ({ tool, task }: PdfService) => `/tools/${tool}${task ? `?task=${task}` : ""}`;

export function findServices(query: string) {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word && !["pdf", "pdfs", "to", "a", "the", "my", "from"].includes(word));
  return PDF_GROUPS
    .map((group) => ({ ...group, services: group.services.filter((service) => {
      const text = `${service.title} ${service.description} ${service.words} ${group.title}`.toLowerCase();
      return words.every((word) => text.includes(word));
    }) }))
    .filter((group) => group.services.length);
}
