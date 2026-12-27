import type { PDFDict, PDFDocument, PDFField, PDFOperator, PDFPage, PDFRef } from "pdf-lib";
import { loadTextFonts, type LoadedFonts } from "./textFonts";
import { shapeText, textDirection, unsupportedCharacters } from "./textLayout";
import { createTextWriter } from "./textPdf";

type Pdflib = typeof import("pdf-lib");
type Widget = ReturnType<PDFField["acroField"]["getWidgets"]>[number];

/** Whether the standard form font has every character. It has no Arabic. */
export const isPlainText = (text: string) => /^[\n\r\t\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018-\u201e\u2020-\u2022\u2026\u20ac]*$/.test(text);

/**
 * Draws form answers with our own fonts, so Arabic is joined and in order. Other
 * readers show this picture until someone edits the answer again.
 */
export function createFieldWriter(lib: Pdflib, pdf: PDFDocument, loaded: LoadedFonts) {
  const { PDFArray, PDFDict, PDFName, PDFNumber } = lib;
  const writer = createTextWriter(pdf, loaded);

  function colorOf(settings: PDFDict | undefined, key: string) {
    const value = settings?.lookup(PDFName.of(key));
    if (!(value instanceof PDFArray) || !value.size()) return null;
    const parts = value.asArray().map((_, at) => { const item = value.lookup(at); return item instanceof PDFNumber ? item.asNumber() : 0; });
    return parts.length === 1 ? lib.grayscale(parts[0]) : parts.length === 3 ? lib.rgb(parts[0], parts[1], parts[2]) : parts.length === 4 ? lib.cmyk(parts[0], parts[1], parts[2], parts[3]) : null;
  }

  function draw(widget: Widget, text: string, { multiline, fontSize }: { multiline: boolean; fontSize: number }) {
    const box = widget.getRectangle();
    const raw = widget.dict.lookup(PDFName.of("MK"));
    const settings = raw instanceof PDFDict ? raw : undefined;
    const turned = settings?.lookup(PDFName.of("R"));
    const angle = turned instanceof PDFNumber ? ((turned.asNumber() % 360) + 360) % 360 : 0;
    const [width, height] = angle % 180 ? [box.height, box.width] : [box.width, box.height];
    const operators: PDFOperator[] = [];
    const [background, border] = [colorOf(settings, "BG"), colorOf(settings, "BC")];
    if (background) operators.push(lib.setFillingColor(background), lib.rectangle(0, 0, width, height), lib.fill());
    if (border) operators.push(lib.setStrokingColor(border), lib.setLineWidth(1), lib.rectangle(0.5, 0.5, width - 1, height - 1), lib.stroke());
    const fonts = pdf.context.obj({}) as PDFDict;
    // The text writer only needs somewhere to put fonts and drawing code.
    const surface = {
      ref: pdf.context.nextRef(),
      node: { newFontDictionary(tag: string, ref: PDFRef) { const name = PDFName.of(`${tag}${fonts.entries().length}`); fonts.set(name, ref); return name; } },
      pushOperators: (...next: PDFOperator[]) => { operators.push(...next); },
    } as unknown as PDFPage;
    if (text.trim()) {
      const align = textDirection(text) === "rtl" ? "right" as const : "left" as const;
      const room = width - 4;
      let size = fontSize || Math.min(12, multiline ? 12 : height * 0.68);
      const shape = () => shapeText(loaded.fonts, { text: multiline ? text : text.replace(/\s*\n\s*/g, " "), fontSize: size, align, color: "#000000" }, multiline ? room : Infinity);
      let shaped = shape();
      while (size > 4 && (shaped.width - size * 0.4 > room || shaped.height > height + size * 0.4)) {
        size -= 0.5;
        shaped = shape();
      }
      const x = align === "right" ? width - 2 - shaped.width + size * 0.2 : 2 - size * 0.2;
      const y = multiline ? height - 2 - shaped.height : (height - shaped.height) / 2;
      operators.push(lib.pushGraphicsState(), lib.rectangle(1, 1, width - 2, height - 2), lib.clip(), lib.endPath());
      writer.draw(surface, shaped, size, "#000000", { x, y, width: shaped.width, height: shaped.height }, 0);
      operators.push(lib.popGraphicsState());
    }
    const matrix = { 0: [1, 0, 0, 1, 0, 0], 90: [0, 1, -1, 0, box.width, 0], 180: [-1, 0, 0, -1, box.width, box.height], 270: [0, -1, 1, 0, 0, box.height] }[angle] ?? [1, 0, 0, 1, 0, 0];
    const picture = pdf.context.register(pdf.context.formXObject(operators, { BBox: [0, 0, width, height], Matrix: matrix, Resources: { Font: fonts } }));
    widget.dict.set(PDFName.of("AP"), pdf.context.obj({ N: picture }));
  }

  return { draw, finish: writer.finish };
}

function sizeFrom(field: PDFField) {
  const { acroField } = field;
  const style = acroField.getWidgets().map((widget) => widget.getDefaultAppearance()).find(Boolean) ?? acroField.getDefaultAppearance() ?? "";
  return Number(/([\d.]+)\s+Tf/.exec(style)?.[1] ?? 0);
}

/** Writes pictures for these fields. Text the standard font lacks uses our fonts. */
export async function drawFields(pdf: PDFDocument, fields: PDFField[], loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  const lib = await import("pdf-lib");
  const form = pdf.getForm();
  const plain = form.getDefaultFont();
  let writer: ReturnType<typeof createFieldWriter> | undefined;
  const missing = new Set<string>();
  for (const field of fields) {
    if (field instanceof lib.PDFTextField || field instanceof lib.PDFDropdown) {
      const text = (field instanceof lib.PDFTextField ? field.getText() : field.getSelected().join(", ")) ?? "";
      if (isPlainText(text)) {
        field.updateAppearances(plain);
        continue;
      }
      const loaded = await loadFonts();
      unsupportedCharacters(loaded.fonts, text).forEach((char) => missing.add(char));
      writer ??= createFieldWriter(lib, pdf, loaded);
      for (const widget of field.acroField.getWidgets()) writer.draw(widget, text, { multiline: field instanceof lib.PDFTextField && field.isMultiline(), fontSize: sizeFrom(field) });
      form.markFieldAsClean(field.ref);
    } else if (field instanceof lib.PDFOptionList) {
      try { field.updateAppearances(plain); } catch { form.markFieldAsClean(field.ref); }
    } else if (field instanceof lib.PDFCheckBox || field instanceof lib.PDFRadioGroup) field.defaultUpdateAppearances();
  }
  writer?.finish();
  // Asks other readers to use these pictures rather than draw their own.
  const root = pdf.catalog.lookup(lib.PDFName.of("AcroForm"));
  if (root instanceof lib.PDFDict) root.delete(lib.PDFName.of("NeedAppearances"));
  return [...missing];
}

/** Adds a picture to filled fields that have none. */
export async function completeAppearances(pdf: PDFDocument, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  const lib = await import("pdf-lib");
  if (!pdf.catalog.has(lib.PDFName.of("AcroForm"))) return;
  const incomplete = pdf.getForm().getFields().filter((field) => (field instanceof lib.PDFTextField || field instanceof lib.PDFDropdown)
    && field.acroField.getWidgets().some((widget) => { try { return !widget.getNormalAppearance(); } catch { return true; } }));
  if (incomplete.length) await drawFields(pdf, incomplete, loadFonts);
}
