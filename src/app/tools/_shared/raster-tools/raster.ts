import { keptRect, type Rect } from "./geometry";

export const MAX_BYTES = 20 * 1024 * 1024;
// A "12 megapixel" phone photo is 4032 x 3024, just over 12,000,000 pixels.
export const MEGAPIXEL = 1024 * 1024;
const MAX_PIXELS = 12 * MEGAPIXEL;
const MAX_SIDE = 4096;
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export async function openRaster(file: File, pngOnly: boolean) {
  if (file.size > MAX_BYTES) throw new Error("Choose a file up to 20 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!png && (pngOnly || !jpeg)) throw new Error(pngOnly ? "Choose a static PNG image." : "Choose a static PNG or JPEG image.");

  if (png) {
    if (bytes.length < 33) throw new Error("This PNG file is incomplete.");
    const view = new DataView(bytes.buffer);
    checkSize(view.getUint32(16), view.getUint32(20));
    for (let offset = 8; offset + 12 <= bytes.length;) {
      const type = view.getUint32(offset + 4);
      if (type === 0x6163544c) throw new Error("Animated PNG files are unsupported.");
      if (type === 0x49444154) break;
      offset += 12 + view.getUint32(offset);
    }
  } else {
    checkJpegSize(bytes);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([file], { type: png ? "image/png" : "image/jpeg" }));
  } catch {
    throw new Error("The browser could not open this image. Choose a valid PNG or JPEG file.");
  }
  try {
    checkSize(bitmap.width, bitmap.height);
    return bitmap;
  } catch (error) {
    bitmap.close();
    throw error;
  }
}

function checkJpegSize(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer);
  const startsFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (offset + 2 > bytes.length || marker === 0xda || marker === 0xd9) break;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > bytes.length) break;
    if (startsFrame.has(marker) && length >= 8) {
      checkSize(view.getUint16(offset + 5), view.getUint16(offset + 3));
      return;
    }
    offset += length;
  }
  throw new Error("The browser could not read the size of this JPEG.");
}

function checkSize(width: number, height: number) {
  if (width < 1 || height < 1 || width * height > MAX_PIXELS || Math.max(width, height) > MAX_SIDE) {
    throw new Error("Choose an image up to 12 megapixels and 4,096 pixels on each side.");
  }
}

export function alphaBounds(image: ImageBitmap) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  try {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("The browser could not allocate an image preview.");
    context.drawImage(image, 0, 0);
    return keptRect(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function exportPng(image: ImageBitmap, rect: Rect, padding = 0): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = rect.width + padding * 2;
  canvas.height = rect.height + padding * 2;
  try {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The browser could not allocate the export.");
    context.drawImage(image, rect.x, rect.y, rect.width, rect.height, padding, padding, rect.width, rect.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("The browser could not save this PNG."));
      }, "image/png");
    });
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function loadSample(alternate = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 481;
  canvas.height = 321;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser could not draw the example.");
  context.fillStyle = "#17567b";
  context.fillRect(49, 38, 290, 204);
  context.fillStyle = "#e28652";
  context.beginPath();
  context.arc(alternate ? 317 : 321, alternate ? 168 : 188, 106, 0, 2 * Math.PI);
  context.fill();
  try {
    const bitmap = await createImageBitmap(canvas);
    try {
      const png = await exportPng(bitmap, { x: 0, y: 0, width: bitmap.width, height: bitmap.height });
      return new File([png], alternate ? "sample-2.png" : "sample.png", { type: "image/png" });
    } finally {
      bitmap.close();
    }
  } finally {
    canvas.width = canvas.height = 0;
  }
}
