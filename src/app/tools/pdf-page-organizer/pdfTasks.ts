import { Combine, Copy, FileOutput, Highlighter, ImageIcon, ListOrdered, PenLine, PenTool, RotateCw, Trash2, Type, type LucideIcon } from "lucide-react";

export type PdfTaskId = "merge" | "sign" | "extract" | "reorder" | "remove" | "rotate" | "text" | "highlight" | "image" | "draw" | "duplicate";

export type PdfTask = {
  id: PdfTaskId;
  title: string;
  /** The benefit, shown on the card before any file is open. */
  description: string;
  /** What to do next, shown above the pages. Uses the exact button labels. */
  steps: string;
  icon: LucideIcon;
  tint: string;
  /** Tasks done in the page editor open it at this tool, on one chosen page. */
  editor?: { tool: "text" | "highlight" | "signature" | "image" | "draw"; action: (page: number) => string };
};

const TINTS = {
  orange: "bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]",
  teal: "bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]",
  blue: "bg-[var(--color-info-bg)] text-[var(--color-info-text)]",
  green: "bg-[var(--color-success-bg)] text-[var(--color-success-text)]",
  yellow: "bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]",
  red: "bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]",
};

export const PDF_TASKS: readonly PdfTask[] = [
  {
    id: "merge", title: "Merge PDFs", icon: Combine, tint: TINTS.orange,
    description: "Combine several files into one PDF.",
    steps: "Files join in the order you add them. Use Add PDFs to bring in more, change the page order if you need to, then choose Download all pages.",
  },
  {
    id: "sign", title: "Sign a PDF", icon: PenLine, tint: TINTS.teal,
    description: "Draw, type or upload your signature.",
    steps: "Select the one page you want to sign. The editor then lets you draw, type or upload a visible signature and place it.",
    editor: { tool: "signature", action: (page) => `Sign page ${page}` },
  },
  {
    id: "extract", title: "Extract pages", icon: FileOutput, tint: TINTS.blue,
    description: "Save only the pages you need as a new PDF.",
    steps: "Select the pages to keep, or type a page range. Then choose Export selected. Download all pages would save the whole document.",
  },
  {
    id: "reorder", title: "Reorder pages", icon: ListOrdered, tint: TINTS.green,
    description: "Put pages in the right order.",
    steps: "Drag a page by its handle, or select one page and use Earlier or Later. Move selected moves several pages at once.",
  },
  {
    id: "remove", title: "Remove pages", icon: Trash2, tint: TINTS.red,
    description: "Take out blank or unwanted pages.",
    steps: "Select the pages you do not want, then choose Remove. Undo brings them back. Your original file does not change.",
  },
  {
    id: "rotate", title: "Rotate pages", icon: RotateCw, tint: TINTS.yellow,
    description: "Fix sideways or upside-down scans.",
    steps: "Select the pages to turn, then choose Rotate left or Rotate right.",
  },
  {
    id: "text", title: "Add text", icon: Type, tint: TINTS.blue,
    description: "Add names, dates and notes, in English or Arabic.",
    steps: "Select the one page you want to write on. This adds new text. It does not change text already in the PDF.",
    editor: { tool: "text", action: (page) => `Add text to page ${page}` },
  },
  {
    id: "highlight", title: "Highlight areas", icon: Highlighter, tint: TINTS.yellow,
    description: "Mark the important parts of a page.",
    steps: "Select the one page you want to highlight. A highlight covers an area. It does not select the words underneath.",
    editor: { tool: "highlight", action: (page) => `Highlight page ${page}` },
  },
  {
    id: "image", title: "Add an image", icon: ImageIcon, tint: TINTS.teal,
    description: "Put a logo, photo or stamp on a page.",
    steps: "Select the one page that needs the image. The editor then lets you choose a file, move it and change its size.",
    editor: { tool: "image", action: (page) => `Add an image to page ${page}` },
  },
  {
    id: "draw", title: "Draw on a page", icon: PenTool, tint: TINTS.orange,
    description: "Use a pen, or add lines, arrows, boxes and circles.",
    steps: "Select the one page you want to draw on. Drawings are added on top of the page. They do not hide what is underneath for good.",
    editor: { tool: "draw", action: (page) => `Draw on page ${page}` },
  },
  {
    id: "duplicate", title: "Duplicate pages", icon: Copy, tint: TINTS.green,
    description: "Repeat a page, such as a blank form.",
    steps: "Select the pages to copy, then choose Duplicate. Each copy appears after its original.",
  },
];

export const START_TASK_EVENT = "darma:pdf-studio-task";
