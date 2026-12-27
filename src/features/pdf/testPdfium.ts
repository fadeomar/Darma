// Test helper only: a second PDF engine, so results are not judged by one reader.
import { readFileSync } from "node:fs";
import { init, type WrappedPdfiumModule } from "@embedpdf/pdfium";

let engine: Promise<WrappedPdfiumModule> | undefined;
async function pdfium() {
  engine ??= (async () => {
    const file = readFileSync("node_modules/@embedpdf/pdfium/dist/pdfium.wasm");
    const lib = await init({ wasmBinary: file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer });
    lib.PDFiumExt_Init();
    return lib;
  })();
  return engine;
}

export type Drawn = { width: number; height: number; at: (x: number, y: number) => [number, number, number]; data: Uint8Array };

/** Draws a page. `at` takes fractions of the page from the top left. */
export async function drawWithPdfium(bytes: Uint8Array, page = 1, scale = 1): Promise<Drawn> {
  const lib = await pdfium();
  const engineModule = lib.pdfium as typeof lib.pdfium & { HEAPU8: Uint8Array };
  const memory = engineModule.wasmExports.malloc(bytes.length);
  engineModule.HEAPU8.set(bytes, memory);
  const doc = lib.FPDF_LoadMemDocument(memory, bytes.length, "");
  if (!doc) throw new Error("PDFium could not open the file.");
  const handle = lib.FPDF_LoadPage(doc, page - 1);
  const [width, height] = [Math.round(lib.FPDF_GetPageWidthF(handle) * scale), Math.round(lib.FPDF_GetPageHeightF(handle) * scale)];
  const bitmap = lib.FPDFBitmap_Create(width, height, 0);
  lib.FPDFBitmap_FillRect(bitmap, 0, 0, width, height, 0xffffffff);
  lib.FPDF_RenderPageBitmap(bitmap, handle, 0, 0, width, height, 0, 1);
  // Form fields are drawn separately from the page.
  const info = lib.PDFiumExt_OpenFormFillInfo();
  const form = lib.PDFiumExt_InitFormFillEnvironment(doc, info);
  lib.FPDF_FFLDraw(form, bitmap, handle, 0, 0, width, height, 0, 1);
  lib.PDFiumExt_ExitFormFillEnvironment(form);
  lib.PDFiumExt_CloseFormFillInfo(info);
  const start = lib.FPDFBitmap_GetBuffer(bitmap);
  const data = engineModule.HEAPU8.slice(start, start + width * height * 4);
  lib.FPDFBitmap_Destroy(bitmap);
  lib.FPDF_ClosePage(handle);
  lib.FPDF_CloseDocument(doc);
  engineModule.wasmExports.free(memory);
  return {
    width, height, data,
    at(x, y) {
      const from = (Math.min(height - 1, Math.floor(y * height)) * width + Math.min(width - 1, Math.floor(x * width))) * 4;
      return [data[from + 2], data[from + 1], data[from]];
    },
  };
}

/** The largest difference between the red, green and blue of any pixel. */
export function strongestColor({ data }: Drawn) {
  let most = 0;
  for (let at = 0; at < data.length; at += 4) most = Math.max(most, Math.max(data[at], data[at + 1], data[at + 2]) - Math.min(data[at], data[at + 1], data[at + 2]));
  return most;
}
