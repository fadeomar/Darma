import type { PDFDict, PDFObject, PDFRawStream } from "pdf-lib";
import { breathe, loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";
import { canvasToBlob, releaseCanvas } from "@/features/pdf/renderPage";

export type CompressLevel = "small" | "balanced" | "best";
export const LEVELS: Record<CompressLevel, { dpi: number; quality: number }> = {
  small: { dpi: 110, quality: 0.6 },
  balanced: { dpi: 150, quality: 0.75 },
  best: { dpi: 220, quality: 0.85 },
};

type Pdflib = typeof import("pdf-lib");

/** Colours in each pixel, for the colour types that can be redrawn safely. */
function channels({ PDFArray, PDFName, PDFNumber, PDFStream }: Pdflib, dict: PDFDict): 1 | 3 | null {
  const space = dict.lookup(PDFName.of("ColorSpace"));
  if (space === PDFName.of("DeviceRGB")) return 3;
  if (space === PDFName.of("DeviceGray")) return 1;
  if (space instanceof PDFArray && space.lookup(0) === PDFName.of("ICCBased")) {
    const profile = space.lookup(1);
    const count = profile instanceof PDFStream ? profile.dict.lookup(PDFName.of("N")) : undefined;
    if (count instanceof PDFNumber && (count.asNumber() === 1 || count.asNumber() === 3)) return count.asNumber() as 1 | 3;
  }
  return null;
}

/** The picture as the browser sees it, or null for kinds we leave alone. */
async function readImage(lib: Pdflib, stream: PDFRawStream): Promise<{ source: CanvasImageSource; width: number; height: number; colors: 1 | 3; close: () => void } | null> {
  const { PDFBool, PDFName, PDFNumber, decodePDFRawStream } = lib;
  const { dict } = stream;
  const has = (name: string) => dict.has(PDFName.of(name));
  if (has("Decode") || has("Mask") || dict.lookup(PDFName.of("ImageMask")) === PDFBool.True) return null;
  // Colours already mixed with their transparency would no longer match it.
  const mask = dict.lookup(PDFName.of("SMask"));
  if (mask instanceof lib.PDFStream && mask.dict.has(PDFName.of("Matte"))) return null;
  const colors = channels(lib, dict);
  const filter = dict.lookup(PDFName.of("Filter"));
  const number = (name: string) => { const value = dict.lookup(PDFName.of(name)); return value instanceof PDFNumber ? value.asNumber() : 0; };
  const [width, height] = [number("Width"), number("Height")];
  if (!colors || !width || !height || number("BitsPerComponent") !== 8) return null;
  if (filter === PDFName.of("DCTDecode")) {
    try {
      // Numbers are kept as stored, because the PDF has its own colour details.
      const bitmap = await createImageBitmap(new Blob([stream.getContents() as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }), { colorSpaceConversion: "none" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, colors, close: () => bitmap.close() };
    } catch {
      return null;
    }
  }
  if (filter !== PDFName.of("FlateDecode") || has("DecodeParms") || width * height > 50_000_000) return null;
  const raw = decodePDFRawStream(stream).decode();
  if (raw.length !== width * height * colors) return null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let from = 0, to = 0; from < raw.length; to += 4) {
    pixels[to] = raw[from];
    pixels[to + 1] = raw[colors === 3 ? from + 1 : from];
    pixels[to + 2] = raw[colors === 3 ? from + 2 : from];
    pixels[to + 3] = 255;
    from += colors;
  }
  const bitmap = await createImageBitmap(new ImageData(pixels, width, height));
  return { source: bitmap, width, height, colors, close: () => bitmap.close() };
}

/** Makes the pictures in a PDF smaller. Text, lines and unusual pictures are not touched. */
export async function compressPdf(bytes: ArrayBuffer | Uint8Array, level: CompressLevel, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const lib = await import("pdf-lib");
  const { PDFName, PDFRawStream: RawStream } = lib;
  const pdf = await loadEditablePdf(bytes);
  const { dpi, quality } = LEVELS[level];
  // No picture is shown larger than the largest page.
  const longest = Math.max(...pdf.getPages().map((page) => Math.max(page.getWidth(), page.getHeight()))) / 72 * dpi;
  const masks = new Set<PDFObject | undefined>();
  const images: Array<[Parameters<typeof pdf.context.assign>[0], PDFRawStream]> = [];
  for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
    if (!(object instanceof RawStream) || object.dict.get(PDFName.of("Subtype")) !== PDFName.of("Image")) continue;
    masks.add(object.dict.get(PDFName.of("SMask")));
    images.push([ref, object]);
  }
  let changed = 0;
  for (const [index, [ref, stream]] of images.entries()) {
    await breathe(signal);
    const before = stream.getContents().length;
    // Transparency, and pictures too small to matter, stay as they are.
    const image = masks.has(ref) || before < 4096 ? null : await readImage(lib, stream);
    if (image) {
      const scale = Math.min(1, longest / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d")!.drawImage(image.source, 0, 0, canvas.width, canvas.height);
      image.close();
      const jpeg = new Uint8Array(await (await canvasToBlob(canvas, "image/jpeg", quality)).arrayBuffer());
      // A little smaller is not worth losing quality for.
      if (jpeg.length < before * 0.9) {
        const dict = stream.dict.clone(pdf.context);
        dict.set(PDFName.of("Width"), pdf.context.obj(canvas.width));
        dict.set(PDFName.of("Height"), pdf.context.obj(canvas.height));
        dict.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
        // The new picture always has three colours.
        if (image.colors === 1) dict.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
        pdf.context.assign(ref, RawStream.of(dict, jpeg));
        changed += 1;
      }
      releaseCanvas(canvas);
    }
    onProgress(index + 1, images.length);
  }
  return { blob: await pdfBlob(pdf), images: images.length, changed };
}
