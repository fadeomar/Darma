import type { PDFDict, PDFDocument, PDFField } from "pdf-lib";
import { loadEditablePdf, pdfBlob, shownRect } from "@/features/pdf/editPdf";
import { completeAppearances, drawFields } from "@/features/pdf/formText";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";
import { flattenInto, hasSignature } from "../flatten-pdf/engine";

export type FormValue = string | boolean | string[];
export type FormField = {
  name: string;
  kind: "text" | "multiline" | "check" | "radio" | "choice" | "list";
  label: string;
  value: FormValue;
  options: string[];
  /** From 1. 0 when the field is on no page. */
  page: number;
  /** Where each part of the field is, as fractions of the page people see. */
  places: Array<{ page: number; rect: { x: number; y: number; width: number; height: number } }>;
  required: boolean;
  readOnly: boolean;
  maxLength?: number;
};
export type FormDetails = {
  fields: FormField[];
  /** Buttons and certificate signature boxes. */
  unsupported: number;
  /** An Adobe form type that needs its own program. */
  xfa: boolean;
  scripts: boolean;
  signed: boolean;
};

type Pdflib = typeof import("pdf-lib");

/** "customer_name" and "customerName" become "Customer name". */
export function tidyName(name: string) {
  const last = name.split(".").at(-1)!.replace(/\[\d+\]$/, "");
  const words = last.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : name;
}

function describe({ PDFHexString, PDFName, PDFString }: Pdflib, dict: PDFDict) {
  const text = dict.lookup(PDFName.of("TU"));
  return text instanceof PDFString || text instanceof PDFHexString ? text.decodeText().trim() : "";
}

function readField(lib: Pdflib, pdf: PDFDocument, field: PDFField, pageOf: Map<PDFDict, number>): FormField | null {
  const name = field.getName();
  const widgets = field.acroField.getWidgets();
  const places = widgets.flatMap((widget) => {
    const page = pageOf.get(widget.dict);
    return page ? [{ page, rect: shownRect(pdf.getPage(page - 1), widget.getRectangle()) }] : [];
  });
  const base = {
    name, label: describe(lib, field.acroField.dict) || widgets.map((widget) => describe(lib, widget.dict)).find(Boolean) || tidyName(name),
    page: places[0]?.page ?? 0, places, required: field.isRequired(), readOnly: field.isReadOnly(), options: [] as string[],
  };
  if (field instanceof lib.PDFTextField) {
    return { ...base, kind: field.isMultiline() ? "multiline" : "text", value: field.getText() ?? "", maxLength: field.getMaxLength() };
  }
  if (field instanceof lib.PDFCheckBox) return { ...base, kind: "check", value: field.isChecked() };
  if (field instanceof lib.PDFRadioGroup) return { ...base, kind: "radio", value: field.getSelected() ?? "", options: [...new Set(field.getOptions())] };
  if (field instanceof lib.PDFDropdown) return { ...base, kind: "choice", value: field.getSelected()[0] ?? "", options: field.getOptions() };
  if (field instanceof lib.PDFOptionList) return { ...base, kind: "list", value: field.getSelected(), options: field.getOptions() };
  return null;
}

export async function readForm(bytes: ArrayBuffer | Uint8Array): Promise<FormDetails> {
  const [lib, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const { PDFDict, PDFName } = lib;
  const root = pdf.catalog.lookup(PDFName.of("AcroForm"));
  const details: FormDetails = { fields: [], unsupported: 0, xfa: false, scripts: false, signed: hasSignature(lib, pdf) };
  if (!(root instanceof PDFDict)) return details;
  // Read first: pdf-lib removes this part when it opens the form.
  details.xfa = root.has(PDFName.of("XFA"));
  const pageOf = new Map<PDFDict, number>();
  pdf.getPages().forEach((page, index) => {
    const annotations = page.node.Annots();
    for (let at = 0; at < (annotations?.size() ?? 0); at += 1) {
      const annotation = annotations!.lookup(at);
      if (annotation instanceof PDFDict) pageOf.set(annotation, index + 1);
    }
  });
  for (const field of pdf.getForm().getFields()) {
    if (field.acroField.dict.has(PDFName.of("AA"))) details.scripts = true;
    let read: FormField | null = null;
    // One damaged field should not hide the others.
    try { read = readField(lib, pdf, field, pageOf); } catch { /* counted below */ }
    if (read) details.fields.push(read);
    else details.unsupported += 1;
  }
  // Down the page, in the order people read it.
  details.fields.sort((a, b) => a.page - b.page || Math.round(((a.places[0]?.rect.y ?? 0) - (b.places[0]?.rect.y ?? 0)) * 60) || (a.places[0]?.rect.x ?? 0) - (b.places[0]?.rect.x ?? 0));
  return details;
}

/** Fills only the answers that changed, so everything else keeps its own look. */
export async function fillForm(bytes: ArrayBuffer | Uint8Array, values: Record<string, FormValue>, flatten: boolean, signal: AbortSignal, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  const [lib, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const form = pdf.getForm();
  const changed: PDFField[] = [];
  for (const [name, value] of Object.entries(values)) {
    signal.throwIfAborted();
    const field = form.getFieldMaybe(name);
    if (!field) continue;
    if (field instanceof lib.PDFTextField) field.setText(String(value) || undefined);
    else if (field instanceof lib.PDFCheckBox) { if (value) field.check(); else field.uncheck(); }
    else if (field instanceof lib.PDFRadioGroup || field instanceof lib.PDFDropdown) { if (value) field.select(String(value)); else field.clear(); }
    else if (field instanceof lib.PDFOptionList) { if (Array.isArray(value) && value.length) field.select(value); else field.clear(); }
    changed.push(field);
  }
  const missing = await drawFields(pdf, changed, loadFonts);
  if (flatten) {
    await completeAppearances(pdf, loadFonts);
    await flattenInto(pdf, { fields: true, comments: false }, signal, () => {});
  }
  return { blob: await pdfBlob(pdf), missing };
}
