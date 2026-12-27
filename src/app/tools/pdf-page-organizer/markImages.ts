import { textDirection } from "@/features/pdf/textLayout";
import type { TextStyle } from "@/features/pdf/page/pageMarks";

export type MarkImage = { png: string; aspect: number };
/** Rendered text with its natural size in PDF points. */
export type TextImage = { png: string; width: number; height: number };

const TEXT_FONT = "system-ui, sans-serif";
const SCRIPT_FONT = '"Segoe Script", "Snell Roundhand", "Brush Script MT", "Dancing Script", cursive';

function readCanvas(canvas: HTMLCanvasElement): MarkImage {
  return { png: canvas.toDataURL("image/png"), aspect: canvas.width / canvas.height };
}

/** Breaks typed lines at spaces so none is wider than `maxWidth`. */
export function wrapLines(text: string, maxWidth: number, measure: (line: string) => number) {
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
    return lines;
  });
}

/**
 * Draws text to a transparent image, which keeps the browser's Arabic shaping
 * and bidirectional layout in the exported PDF.
 */
export function drawText({ text, fontSize, color, align }: TextStyle, maxWidth: number): TextImage {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  // Pixels per point: sharp in print, within canvas limits for very large blocks.
  let scale = 4;
  const measureAt = () => {
    ctx.font = `${fontSize * scale}px ${TEXT_FONT}`;
    const lines = wrapLines(text, maxWidth * scale, (line) => ctx.measureText(line).width);
    const widest = Math.max(1, ...lines.map((line) => ctx.measureText(line).width));
    return { lines, widest };
  };
  let layout = measureAt();
  const lineHeightAt = () => fontSize * scale * 1.4;
  while (scale > 1 && (layout.widest > 4000 || layout.lines.length * lineHeightAt() > 4000)) {
    scale /= 2;
    layout = measureAt();
  }
  const pad = fontSize * scale * 0.2;
  const lineHeight = lineHeightAt();
  canvas.width = Math.ceil(layout.widest + pad * 2);
  canvas.height = Math.ceil(layout.lines.length * lineHeight);
  ctx.font = `${fontSize * scale}px ${TEXT_FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  layout.lines.forEach((line, index) => {
    ctx.direction = textDirection(line);
    const spare = layout.widest - ctx.measureText(line).width;
    const x = pad + (align === "left" ? 0 : align === "right" ? spare : spare / 2);
    ctx.fillText(line, x, (index + 0.5) * lineHeight);
  });
  return { png: canvas.toDataURL("image/png"), width: canvas.width / scale, height: canvas.height / scale };
}

/** Bounds of the visible pixels in RGBA data, or null when everything is clear. */
export function inkBounds(data: Uint8ClampedArray, width: number, height: number) {
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // Ignore the near-invisible haze some exporters leave around a signature.
      if (data[(y * width + x) * 4 + 3] < 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
}

/** Removes transparent padding, leaving a small margin. */
function trim(canvas: HTMLCanvasElement): MarkImage | null {
  const { width, height } = canvas;
  const bounds = inkBounds(canvas.getContext("2d")!.getImageData(0, 0, width, height).data, width, height);
  if (!bounds) return null;
  const cropped = document.createElement("canvas");
  cropped.width = bounds.width + 8;
  cropped.height = bounds.height + 8;
  cropped.getContext("2d")!.drawImage(canvas, bounds.left, bounds.top, bounds.width, bounds.height, 4, 4, bounds.width, bounds.height);
  return readCanvas(cropped);
}

export async function readSignatureImage(file: File): Promise<MarkImage> {
  if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a PNG or JPEG up to 5 MB.");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = trim(canvas);
    if (!image) throw new Error("Choose an image with something visible in it.");
    return image;
  } finally {
    bitmap.close();
  }
}

/** A picture for the page. Drawn again, which turns photos upright and drops hidden details. */
export async function readPageImage(file: File): Promise<{ src: string; aspect: number }> {
  if (file.size > 25 * 1024 * 1024) throw new Error("Choose an image up to 25 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error("Your browser could not open this image. Try a JPG or PNG."); });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("Your browser could not open this image. Try a JPG or PNG.");
    const scale = Math.min(1, 2200 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Photos have no see-through parts, and are much smaller as JPG.
    return { src: file.type === "image/jpeg" ? canvas.toDataURL("image/jpeg", 0.9) : canvas.toDataURL("image/png"), aspect: canvas.width / canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A quarter turn to the right. */
export async function turnImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [image.naturalHeight, image.naturalWidth];
  const context = canvas.getContext("2d")!;
  context.translate(canvas.width, 0);
  context.rotate(Math.PI / 2);
  context.drawImage(image, 0, 0);
  return src.startsWith("data:image/jpeg") ? canvas.toDataURL("image/jpeg", 0.92) : canvas.toDataURL("image/png");
}

export function readDrawnSignature(canvas: HTMLCanvasElement): MarkImage | null {
  return trim(canvas);
}

export function drawTypedSignature(name: string): MarkImage | null {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = `96px ${SCRIPT_FONT}`;
  ctx.font = font;
  canvas.width = Math.min(2400, Math.ceil(ctx.measureText(name).width + 120));
  canvas.height = 220;
  ctx.font = font;
  ctx.direction = textDirection(name);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#172238";
  ctx.fillText(name, canvas.width / 2, canvas.height / 2, canvas.width - 40);
  return trim(canvas);
}
