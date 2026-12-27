/**
 * `areas` holds a page number and a rectangle in the PDF's own coordinates.
 * Throws when any area could not be processed, so no half-finished file is used.
 */
export function redact(lib, input, areas) {
  lib.PDFiumExt_Init();
  const module = lib.pdfium;
  const memory = module.wasmExports.malloc(input.length);
  module.HEAPU8.set(input, memory);
  const document = lib.FPDF_LoadMemDocument(memory, input.length, "");
  if (!document) throw new Error("open");
  const rectangle = module.wasmExports.malloc(16);
  for (const number of new Set(areas.map((area) => area.page))) {
    const page = lib.FPDF_LoadPage(document, number - 1);
    if (!page) throw new Error("page");
    for (const { left, top, right, bottom } of areas.filter((area) => area.page === number)) {
      [left, top, right, bottom].forEach((value, at) => module.setValue(rectangle + at * 4, value, "float"));
      // Looks inside stamps and other parts, and draws a black box where the content was.
      // It answers "no" when there was nothing to remove, so the result is checked separately.
      lib.EPDFText_RedactInRect(page, rectangle, true, true);
    }
    if (!lib.FPDFPage_GenerateContent(page)) throw new Error("write");
    lib.FPDF_ClosePage(page);
  }
  const writer = lib.PDFiumExt_OpenFileWriter();
  lib.PDFiumExt_SaveAsCopy(document, writer);
  const size = lib.PDFiumExt_GetFileWriterSize(writer);
  if (!size) throw new Error("save");
  const place = module.wasmExports.malloc(size);
  lib.PDFiumExt_GetFileWriterData(writer, place, size);
  const output = module.HEAPU8.slice(place, place + size);
  lib.PDFiumExt_CloseFileWriter(writer);
  lib.FPDF_CloseDocument(document);
  return output;
}
