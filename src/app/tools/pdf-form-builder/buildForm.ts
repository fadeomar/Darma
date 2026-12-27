import { loadEditablePdf, pageFrame, pdfBlob } from "@/features/pdf/editPdf";
import { drawFields } from "@/features/pdf/formText";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";

export type NewField = {
  id: string;
  kind: "text" | "multiline" | "check" | "radio";
  /** Used by programs that read the answers. Radio buttons with the same name are one question. */
  name: string;
  /** Read out by screen readers. */
  label: string;
  value: string;
  checked: boolean;
  required: boolean;
  page: number;
  /** Fractions of the page people see. */
  rect: { x: number; y: number; width: number; height: number };
};

/** The first problem with the names, or null. */
export function fieldProblem(fields: NewField[], existing: string[]): { id: string; message: string } | null {
  const seen = new Map<string, NewField>();
  for (const field of fields) {
    const name = field.name.trim();
    if (!name) return { id: field.id, message: "Give this field a name." };
    if (/[.\u0000-\u001f]/.test(name)) return { id: field.id, message: "Names cannot contain a full stop." };
    if (existing.includes(name)) return { id: field.id, message: `The PDF already has a field named ${name}. Use another name.` };
    const other = seen.get(name);
    if (other && !(field.kind === "radio" && other.kind === "radio")) return { id: field.id, message: `Two fields are named ${name}. Give each one its own name.` };
    if (field.kind === "radio") {
      if (!field.value.trim()) return { id: field.id, message: "Say which answer this radio button is for." };
      if (fields.some((item) => item !== field && item.kind === "radio" && item.name.trim() === name && item.value.trim() === field.value.trim())) return { id: field.id, message: `Two radio buttons in ${name} have the same answer.` };
    }
    seen.set(name, field);
  }
  return null;
}

export async function existingNames(bytes: ArrayBuffer | Uint8Array) {
  const [{ PDFName }, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  return pdf.catalog.has(PDFName.of("AcroForm")) ? pdf.getForm().getFields().map((field) => field.getName()) : [];
}

export async function buildForm(bytes: ArrayBuffer | Uint8Array, fields: NewField[], signal: AbortSignal, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  const [lib, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const { degrees, PDFHexString, PDFName, rgb } = lib;
  const form = pdf.getForm();
  const look = { borderColor: rgb(0.35, 0.38, 0.45), borderWidth: 1, backgroundColor: rgb(1, 1, 1) };
  const radios = new Map<string, ReturnType<typeof form.createRadioGroup>>();
  const written = [];
  for (const field of fields) {
    signal.throwIfAborted();
    const page = pdf.getPage(field.page - 1);
    const frame = pageFrame(page);
    const { rect } = field;
    const size = { width: rect.width * frame.width, height: rect.height * frame.height };
    // The corner that is bottom left once the field is turned with the page.
    const corner = frame.toPdf(rect.x * frame.width, (1 - rect.y - rect.height) * frame.height);
    const place = { ...corner, ...size, rotate: degrees(frame.angle), ...look };
    const name = field.name.trim();
    if (field.kind === "radio") {
      let group = radios.get(name);
      if (!group) {
        group = form.createRadioGroup(name);
        radios.set(name, group);
      }
      const side = Math.min(size.width, size.height);
      group.addOptionToPage(field.value.trim(), page, { ...place, width: side, height: side });
      if (field.checked) group.select(field.value.trim());
      if (field.required) group.enableRequired();
      const widget = group.acroField.getWidgets().at(-1)!;
      widget.dict.set(PDFName.of("TU"), PDFHexString.fromText(field.label.trim() || field.value.trim()));
      continue;
    }
    const made = field.kind === "check" ? form.createCheckBox(name) : form.createTextField(name);
    if (made instanceof lib.PDFTextField) {
      if (field.kind === "multiline") made.enableMultiline();
      made.addToPage(page, place);
      if (field.value) made.setText(field.value);
      written.push(made);
    } else {
      const side = Math.min(size.width, size.height);
      made.addToPage(page, { ...place, width: side, height: side });
      if (field.checked) made.check();
    }
    if (field.required) made.enableRequired();
    made.acroField.dict.set(PDFName.of("TU"), PDFHexString.fromText(field.label.trim() || name));
  }
  await drawFields(pdf, written, loadFonts);
  return pdfBlob(pdf);
}
