import { formatLabel, limitLabel } from "./formatUtils";
import type { FitMode, Goal, OutputMimeType, Settings, SourceImage } from "./types";

export const MAX_FILES = 20;
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
/** Pixels are held in memory at 4 bytes each, so this is about 256 MB for one picture. */
export const MAX_PIXELS = 64_000_000;
/** The longest side a WebP file can have. */
export const MAX_SIDE = 16_383;

export const LEVELS = [
  { id: "best", label: "Best quality", hint: "Looks the same. Saves the least.", quality: 92 },
  { id: "balanced", label: "Balanced", hint: "Good for most pictures.", quality: 78 },
  { id: "small", label: "Smallest size", hint: "Saves the most. You may see some blur.", quality: 50 },
] as const;

export const LIMIT_CHOICES = ["100", "200", "500", "1000", "2000"];

export const DEFAULT_SETTINGS: Settings = {
  goal: "smaller",
  quality: 78,
  format: "auto",
  limitOn: false,
  limitKB: "500",
  allowShrink: true,
  resize: "none",
  width: "",
  height: "",
  percent: "50",
  fit: "inside",
  cropFrom: "center",
  noEnlarge: true,
  background: "#ffffff",
  presetId: null,
};

const GOAL_SETTINGS: Record<Goal, Partial<Settings>> = {
  smaller: {},
  batch: {},
  limit: { limitOn: true },
  platform: { resize: "box" },
  convert: { format: "image/webp", quality: 85 },
};

export function settingsForGoal(goal: Goal): Settings {
  return { ...DEFAULT_SETTINGS, ...GOAL_SETTINGS[goal], goal };
}

const wholeNumber = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value) : NaN);
const validSide = (value: string) => {
  const side = wholeNumber(value);
  return side >= 1 && side <= MAX_SIDE;
};

export type SettingsErrors = Partial<Record<"width" | "height" | "percent" | "limitKB", string>>;

export function validateSettings(settings: Settings): SettingsErrors {
  const errors: SettingsErrors = {};
  const sideError = `Enter a whole number from 1 to ${MAX_SIDE.toLocaleString("en-GB")}.`;
  const { resize, fit } = settings;
  const needsBoth = resize === "box" && fit !== "inside";

  if (resize === "width" && !validSide(settings.width)) errors.width = sideError;
  if (resize === "height" && !validSide(settings.height)) errors.height = sideError;
  if (resize === "box") {
    const noWidth = !settings.width.trim();
    const noHeight = !settings.height.trim();
    if (needsBoth || !noWidth || noHeight) {
      if (!validSide(settings.width)) errors.width = noWidth && noHeight && !needsBoth ? "Enter a width, a height or both." : sideError;
    }
    if (needsBoth || !noHeight) {
      if (!validSide(settings.height)) errors.height = sideError;
    }
    // One side is enough when the whole picture has to fit.
    if (!needsBoth && noWidth && validSide(settings.height)) delete errors.width;
  }
  if (resize === "percent") {
    const percent = wholeNumber(settings.percent);
    if (!(percent >= 1 && percent <= 400)) errors.percent = "Enter a whole number from 1 to 400.";
  }
  if (settings.limitOn) {
    const limit = Number(settings.limitKB);
    if (!settings.limitKB.trim() || !(limit >= 5 && limit <= 50_000)) errors.limitKB = "Enter a size from 5 to 50,000 KB.";
  }
  return errors;
}

export type SizePlan = {
  /** The part of the original that is used. */
  crop: { x: number; y: number; width: number; height: number };
  width: number;
  height: number;
  cropped: boolean;
  stretched: boolean;
  /** True when the size asked for was larger than the picture and enlarging is off. */
  heldBack: boolean;
};

const side = (value: number) => Math.max(1, Math.round(value));

export function planSize(width: number, height: number, settings: Settings): SizePlan {
  const whole: SizePlan = {
    crop: { x: 0, y: 0, width, height },
    width,
    height,
    cropped: false,
    stretched: false,
    heldBack: false,
  };
  const scaled = (wanted: number): SizePlan => {
    const heldBack = settings.noEnlarge && wanted > 1;
    const scale = heldBack ? 1 : wanted;
    return { ...whole, width: side(width * scale), height: side(height * scale), heldBack };
  };
  const targetWidth = validSide(settings.width) ? Number(settings.width) : 0;
  const targetHeight = validSide(settings.height) ? Number(settings.height) : 0;

  switch (settings.resize) {
    case "percent":
      return Number(settings.percent) > 0 ? scaled(Number(settings.percent) / 100) : whole;
    case "width":
      return targetWidth ? scaled(targetWidth / width) : whole;
    case "height":
      return targetHeight ? scaled(targetHeight / height) : whole;
    case "box":
      break;
    default:
      return whole;
  }

  if (!targetWidth && !targetHeight) return whole;
  if (settings.fit === "inside" || !targetWidth || !targetHeight) {
    return scaled(Math.min(targetWidth ? targetWidth / width : Infinity, targetHeight ? targetHeight / height : Infinity));
  }

  if (settings.fit === "stretch") {
    const outWidth = settings.noEnlarge ? Math.min(targetWidth, width) : targetWidth;
    const outHeight = settings.noEnlarge ? Math.min(targetHeight, height) : targetHeight;
    return {
      ...whole,
      width: outWidth,
      height: outHeight,
      stretched: Math.abs(outWidth / outHeight / (width / height) - 1) > 0.01,
      heldBack: outWidth !== targetWidth || outHeight !== targetHeight,
    };
  }

  // Crop: take the largest area with the wanted shape, then scale it.
  const shape = targetWidth / targetHeight;
  const cropWidth = Math.min(width, height * shape);
  const cropHeight = Math.min(height, width / shape);
  const spareX = width - cropWidth;
  const spareY = height - cropHeight;
  const { cropFrom } = settings;
  const x = cropFrom === "left" ? 0 : cropFrom === "right" ? spareX : spareX / 2;
  const y = cropFrom === "top" ? 0 : cropFrom === "bottom" ? spareY : spareY / 2;
  const heldBack = settings.noEnlarge && targetWidth > Math.ceil(cropWidth);
  return {
    crop: { x, y, width: cropWidth, height: cropHeight },
    width: heldBack ? side(cropWidth) : targetWidth,
    height: heldBack ? side(cropHeight) : targetHeight,
    cropped: spareX >= 1 || spareY >= 1,
    stretched: false,
    heldBack,
  };
}

/**
 * Automatic format:
 * - JPG and WebP files keep their format.
 * - PNG files barely shrink in a browser, so they become WebP, which keeps see-through areas.
 * - With a size limit the file is probably for a form. JPG is used where it can be,
 *   because more forms accept it.
 */
export function resolveFormat(
  settings: Pick<Settings, "format" | "limitOn">,
  source: Pick<SourceImage, "type" | "transparent">,
  canSaveWebp: boolean,
): OutputMimeType {
  if (settings.format === "original") return source.type;
  if (settings.format !== "auto") return settings.format;
  if (source.type === "image/webp" && !canSaveWebp) return source.transparent ? "image/png" : "image/jpeg";
  if (source.type !== "image/png") return source.type;
  if (settings.limitOn && !source.transparent) return "image/jpeg";
  if (canSaveWebp) return "image/webp";
  return source.transparent ? "image/png" : "image/jpeg";
}

/** True when two groups of settings would make the same file. */
export function sameOutput(a: Settings, b: Settings): boolean {
  const key = (settings: Settings) =>
    JSON.stringify({ ...settings, goal: null, presetId: null, limitKB: settings.limitOn ? settings.limitKB : null });
  return key(a) === key(b);
}

const FIT_TEXT: Record<FitMode, string> = {
  inside: "nothing cut off",
  crop: "edges cut off to fit the shape",
  stretch: "stretched to fit",
};

/** Plain facts about a group of settings. Preset cards use this, so they cannot promise something else. */
export function describeSettings(settings: Settings): string[] {
  const facts: string[] = [];
  const { resize, width, height, fit, format } = settings;
  if (resize === "width") facts.push(`Up to ${width} px wide`);
  if (resize === "height") facts.push(`Up to ${height} px tall`);
  if (resize === "percent") facts.push(`${settings.percent}% of the size`);
  if (resize === "box" && (width || height)) facts.push(`${width || "any"} × ${height || "any"} px`, FIT_TEXT[fit]);
  if (format === "auto") facts.push(settings.limitOn ? "JPG when possible" : "best format picked for you");
  else facts.push(format === "original" ? "same format" : formatLabel(format));
  if (settings.limitOn) facts.push(`under ${limitLabel(settings.limitKB)}`);
  return facts;
}
