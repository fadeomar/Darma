import { formatLabel, limitBytes } from "./formatUtils";
import { inspectFile } from "./inspectFile";
import { MAX_FILE_BYTES, MAX_PIXELS, MAX_SIDE, planSize, resolveFormat, type SizePlan } from "./settings";
import type { OutputImage, OutputMimeType, Settings, SourceImage } from "./types";

const THUMB_SIDE = 320;
const MAX_LIMIT_QUALITY = 0.92;
/** Below these qualities, removing pixels looks better than compressing more. */
const MIN_QUALITY_BEFORE_SHRINK = 0.5;
const MIN_QUALITY = 0.25;
const SMALLEST_SIDE = 64;
/** Older iPhones and iPads silently draw nothing above this many pixels. */
const CANVAS_CHECK_PIXELS = 16_777_216;

export class CancelledError extends Error {}

function stopIfCancelled(signal?: AbortSignal) {
  if (signal?.aborted) throw new CancelledError("Cancelled");
}

function newId(): string {
  // randomUUID is missing on pages that are not served over HTTPS.
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function encode(canvas: HTMLCanvasElement, type: OutputMimeType, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Your browser ran out of memory for this picture. Try a smaller size."));
        // Browsers that cannot write a format hand back a PNG without saying so.
        else if (blob.type !== type) reject(new Error(`This browser cannot save ${formatLabel(type)} files. Choose JPG or PNG.`));
        else resolve(blob);
      },
      type,
      quality,
    );
  });
}

let webpSupport: Promise<boolean> | null = null;

export function canSaveWebp(): Promise<boolean> {
  webpSupport ??= (async () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    canvas.getContext("2d");
    return encode(canvas, "image/webp", 0.8).then(() => true, () => false);
  })();
  return webpSupport;
}

function loadElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This picture is damaged or incomplete, so it could not be opened."));
    image.src = url;
  });
}

function draw(
  image: HTMLImageElement,
  crop: SizePlan["crop"],
  width: number,
  height: number,
  background: string | null,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser ran out of memory for this picture. Try a smaller size.");
  if (width * height > CANVAS_CHECK_PIXELS) {
    context.fillRect(width - 1, height - 1, 1, 1);
    const drawn = context.getImageData(width - 1, height - 1, 1, 1).data[3] === 255;
    if (!drawn) {
      release(canvas);
      throw new Error("This device cannot make a picture this large. Choose a smaller width or height.");
    }
    context.clearRect(width - 1, height - 1, 1, 1);
  }
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
  return canvas;
}

/** Gives the memory back at once. Some browsers otherwise keep it for a while. */
function release(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 0;
}

export async function openImage(file: File): Promise<SourceImage> {
  if (file.size > MAX_FILE_BYTES) throw new Error("This file is over 50 MB, which is the most this tool can open.");
  // PNG and WebP keep these facts near the start of the file.
  const facts = inspectFile(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer()));

  const url = URL.createObjectURL(file);
  try {
    const image = await loadElement(url);
    const { naturalWidth: width, naturalHeight: height } = image;
    if (width * height > MAX_PIXELS) {
      throw new Error(`This picture is ${width} × ${height} px. The most this tool can open is 64 megapixels, for example 8,000 × 8,000 px.`);
    }
    await image.decode().catch(() => {
      throw new Error("This picture is damaged or incomplete, so it could not be opened.");
    });

    const scale = Math.min(1, THUMB_SIDE / Math.max(width, height));
    const thumb = draw(image, { x: 0, y: 0, width, height }, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), null);
    try {
      const transparent = facts.mayBeTransparent && hasTransparentPixel(thumb);
      const blob = await encode(thumb, transparent ? "image/png" : "image/jpeg", 0.8);
      return {
        id: newId(),
        file,
        name: file.name || "image",
        size: file.size,
        type: facts.type,
        width,
        height,
        url,
        thumbUrl: URL.createObjectURL(blob),
        transparent,
        animated: facts.animated,
      };
    } finally {
      release(thumb);
    }
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function hasTransparentPixel(canvas: HTMLCanvasElement): boolean {
  const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let index = 3; index < pixels.length; index += 4) if (pixels[index] < 255) return true;
  return false;
}

export type Encoded = { size: number };
type Attempt<T> = { file: T; quality: number | null; scale: number };

/**
 * Finds the best-looking file under a limit. It tries lower quality first, and removes pixels
 * only when that is allowed and quality alone is not enough.
 * `make` returns the file for a scale (1 is full size) and a quality.
 */
export async function searchForLimit<T extends Encoded>(
  make: (scale: number, quality: number | null) => Promise<T>,
  options: { limit: number; lossless: boolean; allowShrink: boolean; longestSide: number },
): Promise<Attempt<T> & { reached: boolean }> {
  const { limit, lossless, allowShrink, longestSide } = options;
  const top = lossless ? null : MAX_LIMIT_QUALITY;
  const first: Attempt<T> = { file: await make(1, top), quality: top, scale: 1 };
  if (first.file.size <= limit) return { ...first, reached: true };

  const floor = lossless ? null : allowShrink ? MIN_QUALITY_BEFORE_SHRINK : MIN_QUALITY;
  let lowest: Attempt<T> = lossless ? first : { file: await make(1, floor), quality: floor, scale: 1 };

  if (allowShrink) {
    const smallestScale = Math.min(1, SMALLEST_SIDE / longestSide);
    for (let step = 0; step < 10 && lowest.file.size > limit && lowest.scale > smallestScale; step++) {
      // File size follows the pixel count, so the square root is a good guess.
      const guess = lowest.scale * Math.min(0.9, Math.sqrt(limit / lowest.file.size) * 0.97);
      const scale = Math.max(smallestScale, guess);
      lowest = { file: await make(scale, floor), quality: floor, scale };
    }
  }
  if (lowest.file.size > limit) return { ...lowest, reached: false };
  if (floor === null || top === null) return { ...lowest, reached: true };

  // The lowest quality fits, so look for the highest one that still does.
  let best = lowest;
  let low = floor;
  let high = top;
  for (let step = 0; step < 5; step++) {
    const quality = (low + high) / 2;
    const file = await make(best.scale, quality);
    if (file.size <= limit) {
      best = { file, quality, scale: best.scale };
      low = quality;
    } else {
      high = quality;
    }
  }
  return { ...best, reached: true };
}

export async function processImage(source: SourceImage, settings: Settings, signal?: AbortSignal): Promise<OutputImage> {
  stopIfCancelled(signal);
  const plan = planSize(source.width, source.height, settings);
  if (plan.width > MAX_SIDE || plan.height > MAX_SIDE || plan.width * plan.height > MAX_PIXELS) {
    throw new Error(`The new picture would be ${plan.width} × ${plan.height} px, which is too large. Choose a smaller size.`);
  }
  const type = resolveFormat(settings, source, await canSaveWebp());
  const lossless = type === "image/png";
  const background = type === "image/jpeg" ? settings.background : null;

  const image = await loadElement(source.url);
  await image.decode();
  stopIfCancelled(signal);

  let canvas: HTMLCanvasElement | null = null;
  let canvasScale = 0;
  const make = async (scale: number, quality: number | null) => {
    stopIfCancelled(signal);
    if (!canvas || scale !== canvasScale) {
      if (canvas) release(canvas);
      canvas = draw(image, plan.crop, Math.max(1, Math.round(plan.width * scale)), Math.max(1, Math.round(plan.height * scale)), background);
      canvasScale = scale;
    }
    return encode(canvas, type, quality ?? undefined);
  };

  try {
    const limit = settings.limitOn ? limitBytes(settings.limitKB) : null;
    const quality = lossless ? null : settings.quality / 100;
    const result =
      limit === null
        ? { file: await make(1, quality), quality, scale: 1, reached: true }
        : await searchForLimit(make, {
            limit,
            lossless,
            allowShrink: settings.allowShrink,
            longestSide: Math.max(plan.width, plan.height),
          });
    stopIfCancelled(signal);
    return {
      blob: result.file,
      url: URL.createObjectURL(result.file),
      size: result.file.size,
      type,
      width: Math.max(1, Math.round(plan.width * result.scale)),
      height: Math.max(1, Math.round(plan.height * result.scale)),
      quality: result.quality === null ? null : Math.round(result.quality * 100),
      limit: limit === null ? null : { bytes: limit, reached: result.reached },
      shrunkToFit: result.scale < 1,
      cropped: plan.cropped,
      stretched: plan.stretched,
      filledBackground: background && source.transparent ? background : null,
      settings,
    };
  } finally {
    if (canvas) release(canvas);
  }
}

export function releaseOutput(output?: OutputImage) {
  if (output) URL.revokeObjectURL(output.url);
}

export function releaseSource(source: SourceImage) {
  URL.revokeObjectURL(source.url);
  URL.revokeObjectURL(source.thumbUrl);
}
