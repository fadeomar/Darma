import { breathe, loadEditablePdf, pageFrame, pdfBlob } from "@/features/pdf/editPdf";
import { canvasToBlob, releaseCanvas } from "@/features/pdf/renderPage";
import { createStamper } from "@/features/pdf/stampText";
import { loadTextFonts, type LoadedFonts } from "@/features/pdf/textFonts";
import { shapeText, unsupportedCharacters } from "@/features/pdf/textLayout";

export type WatermarkOptions = { text: string; angle: "diagonal" | "straight"; color: string; opacity: number };

/** Characters our fonts cannot write, so people can change them first. */
export async function watermarkProblems(text: string, loadFonts: () => Promise<LoadedFonts> = loadTextFonts) {
  return unsupportedCharacters((await loadFonts()).fonts, text);
}

export async function addWatermark(
  bytes: ArrayBuffer | Uint8Array, pages: number[], { text, angle, color, opacity }: WatermarkOptions, signal: AbortSignal,
  onProgress: (done: number, total: number) => void, loadFonts: () => Promise<LoadedFonts> = loadTextFonts,
) {
  const [pdf, fonts] = await Promise.all([loadEditablePdf(bytes), loadFonts()]);
  const stamper = await createStamper(pdf, fonts);
  const natural = shapeText(fonts.fonts, { text, fontSize: 100, align: "center", color }, Infinity);
  for (const [index, number] of pages.entries()) {
    if (index % 20 === 0) await breathe(signal);
    const page = pdf.getPage(number - 1);
    const box = page.getCropBox();
    const sideways = page.getRotation().angle % 180 !== 0;
    const [width, height] = sideways ? [box.height, box.width] : [box.width, box.height];
    const turn = angle === "straight" ? 0 : Math.atan2(height, width) * 180 / Math.PI;
    // Fits the page, and short words do not fill it.
    const length = angle === "straight" ? width * 0.8 : Math.hypot(width, height) * 0.62;
    const size = Math.min(100 * length / natural.width, Math.min(width, height) * 0.2);
    stamper.stamp(page, { text, size, color, opacity, turn, centre: (frame) => ({ x: frame.width / 2, y: frame.height / 2 }) });
    onProgress(index + 1, pages.length);
  }
  stamper.finish();
  return pdfBlob(pdf);
}

export type ImagePlace = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right" | "tile";
export type ImageWatermark = { png: Uint8Array | ArrayBuffer; share: number; place: ImagePlace; opacity: number; turn: number };

/** Middle points for each copy, from the visible bottom left. */
export function imagePlaces(page: { width: number; height: number }, width: number, height: number, turn: number, place: ImagePlace) {
  const radians = turn * Math.PI / 180;
  const [cos, sin] = [Math.abs(Math.cos(radians)), Math.abs(Math.sin(radians))];
  const [across, down] = [width * cos + height * sin, width * sin + height * cos];
  const edge = Math.min(page.width, page.height) * 0.04;
  if (place === "tile") {
    const columns = Math.max(1, Math.floor(page.width / (across * 1.25)));
    const rows = Math.max(1, Math.floor(page.height / (down * 1.25)));
    return Array.from({ length: columns * rows }, (_, at) => ({ x: page.width * ((at % columns) + 0.5) / columns, y: page.height * (Math.floor(at / columns) + 0.5) / rows }));
  }
  if (place === "center") return [{ x: page.width / 2, y: page.height / 2 }];
  return [{
    x: place.endsWith("left") ? edge + across / 2 : page.width - edge - across / 2,
    y: place.startsWith("bottom") ? edge + down / 2 : page.height - edge - down / 2,
  }];
}

/** Draws the picture again as PNG. This keeps see-through parts and drops hidden details such as location. */
export async function readWatermarkImage(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("empty");
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await canvasToBlob(canvas, "image/png");
    releaseCanvas(canvas);
    return blob;
  } finally { URL.revokeObjectURL(url); }
}

export async function addImageWatermark(bytes: ArrayBuffer | Uint8Array, pages: number[], { png, share, place, opacity, turn }: ImageWatermark, signal: AbortSignal, onProgress: (done: number, total: number) => void) {
  const [{ degrees }, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const image = await pdf.embedPng(png);
  for (const [index, number] of pages.entries()) {
    if (index % 20 === 0) await breathe(signal);
    const page = pdf.getPage(number - 1);
    const frame = pageFrame(page);
    const scale = Math.min(frame.width * share / image.width, frame.height * share / image.height);
    const [width, height] = [image.width * scale, image.height * scale];
    const radians = turn * Math.PI / 180;
    const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
    for (const { x, y } of imagePlaces(frame, width, height, turn, place)) {
      const corner = frame.toPdf(x - (width * cos - height * sin) / 2, y - (width * sin + height * cos) / 2);
      page.drawImage(image, { ...corner, width, height, rotate: degrees(frame.angle + turn), opacity });
    }
    onProgress(index + 1, pages.length);
  }
  return pdfBlob(pdf);
}
