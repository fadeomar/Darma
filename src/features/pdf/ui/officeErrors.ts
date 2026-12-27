import { TableTooWide } from "../flowPdf";
import { OfficeError } from "../office";
import { pdfErrorMessage } from "../pdfFile";

export function officeMessage(kind: "Word" | "Excel", ending: string) {
  return (problem: unknown) => {
    if (problem instanceof TableTooWide) return "This table has too many columns to read on this page. Choose landscape or larger paper.";
    if (!(problem instanceof OfficeError)) return pdfErrorMessage(problem);
    return {
      "not-office": `This is not a ${kind} file we can open. Choose a file that ends in ${ending}.`,
      "old-format": `This file has a password or uses an older ${kind} format. Open it in ${kind} and save a copy as ${ending}, without a password.`,
      "too-large": `This file is too large to open here. Try a smaller one, or save it as PDF from ${kind}.`,
      locked: `This file has a password. Save a copy without one first.`,
      empty: "This file has nothing we can put in a PDF.",
    }[problem.problem];
  };
}
export const MAX_OFFICE_BYTES = 25 * 1024 * 1024;
export function checkOfficeSize(file: File) {
  if (file.size > MAX_OFFICE_BYTES) throw new OfficeError("too-large");
}
