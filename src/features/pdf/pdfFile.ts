import type { PDFDocumentProxy } from "pdfjs-dist";
import { openPdfInWorker } from "./openPdf";

/** Tested on a desktop computer. Do not raise them without tests on real phones. */
export const PDF_MAX_BYTES = 50 * 1024 * 1024;
export const PDF_MAX_PAGES = 300;
const OPEN_TIMEOUT = 15_000;

const MESSAGES = {
  "not-pdf": "This is not a PDF file. Choose a file that ends in .pdf.",
  empty: "This file is empty. Choose another PDF.",
  "too-large": "This file is too large. The limit is 50 MB.",
  "too-many-pages": "This PDF has too many pages. The limit is 300.",
  "needs-password": "This PDF has a password, so we cannot open it here. If you know the password, use Unlock PDF first.",
  "already-protected": "This PDF already has a password. Use Unlock PDF first if you want to change it.",
  restricted: "This PDF limits what can be changed, so this tool cannot save a new version of it.",
  "no-text": "We found no text in this PDF. It may be a scan, which is a picture of a page.",
  broken: "We could not open this PDF. It may be damaged.",
  timeout: "This PDF is taking too long to open. It may be damaged or very complex.",
  "engine-failed": "Part of this tool did not load. Check your connection and try again.",
  "out-of-memory": "Your device ran out of memory. Choose fewer pages or a lower resolution.",
  "format-unsupported": "Your browser cannot save this kind of image. Choose JPG or PNG.",
  "attachments-too-large": "The files attached to this PDF are too large to open here. The limit is 100 MB.",
  "output-too-large": "These images are too large to make together. Choose fewer pages, a lower resolution or JPG.",
} as const;

export type PdfProblem = keyof typeof MESSAGES;

/** A problem we can explain. File names and library errors stay out of it. */
export class PdfError extends Error {
  constructor(readonly code: PdfProblem) {
    super(MESSAGES[code]);
    this.name = "PdfError";
  }
}

export function pdfErrorMessage(error: unknown) {
  return error instanceof PdfError ? error.message : "Something went wrong. Your file has not changed. Try again.";
}

export function isAbort(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

/** Rejects as soon as `signal` aborts, even if `work` never settles. */
export function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException("Cancelled", "AbortError"));
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

/** Quick checks that do not need the PDF engine. */
export async function checkPdfFile(file: File) {
  if (!file.size) throw new PdfError("empty");
  if (file.size > PDF_MAX_BYTES) throw new PdfError("too-large");
  // Readers accept a few bytes before the header, so the start is searched.
  const start = new TextDecoder("latin1").decode(await file.slice(0, 1024).arrayBuffer());
  if (!start.includes("%PDF-")) throw new PdfError("not-pdf");
}

export type OpenPdf = { document: PDFDocumentProxy; pageCount: number; close: () => void };

export async function openPdfFile(file: File, signal: AbortSignal): Promise<OpenPdf> {
  await checkPdfFile(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const { task, close } = await openPdfInWorker(bytes).catch(() => { throw new PdfError("engine-failed"); });
  let timer: number | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new PdfError("timeout")), OPEN_TIMEOUT); });
    const document = await untilAborted(Promise.race([task.promise, timeout]), signal);
    if (document.numPages > PDF_MAX_PAGES) throw new PdfError("too-many-pages");
    return { document, pageCount: document.numPages, close };
  } catch (error) {
    close();
    if (isAbort(error) || error instanceof PdfError) throw error;
    throw new PdfError((error as Error)?.name === "PasswordException" ? "needs-password" : "broken");
  } finally {
    window.clearTimeout(timer);
  }
}
