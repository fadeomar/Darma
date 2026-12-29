import { code128, code39, drawingSVG, ean13, upca } from "@bwip-js/browser";
import type { BarcodeFormat } from "./barcode";

export type BarcodeSettings = { format: BarcodeFormat; scale: number; height: number; showText: boolean; bar: string; background: string };
const encoders = { code128, code39, ean13, upca };

export function renderBarcode(text: string, options: BarcodeSettings) {
  const svg = encoders[options.format]({
    bcid: options.format,
    text,
    scale: options.scale,
    height: options.height,
    includetext: options.showText,
    paddingwidth: 14,
    paddingheight: 4,
    barcolor: options.bar.slice(1),
    textcolor: options.bar.slice(1),
    backgroundcolor: options.background.slice(1),
  }, drawingSVG());
  const viewBox = /^<svg viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  if (!viewBox) throw new Error("Could not determine the barcode dimensions.");
  return {
    width: Number(viewBox[1]), height: Number(viewBox[2]),
    svg: svg.replace("<svg ", `<svg width="${viewBox[1]}" height="${viewBox[2]}" `),
  };
}

export async function barcodePng(symbol: ReturnType<typeof renderBarcode>): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([symbol.svg], { type: "image/svg+xml" }));
  const canvas = document.createElement("canvas");
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    canvas.width = symbol.width;
    canvas.height = symbol.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The browser could not allocate the barcode image.");
    ctx.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not export the barcode PNG.")), "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}
