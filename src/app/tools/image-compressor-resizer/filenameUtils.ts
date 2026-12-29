import { getExtension } from "./formatUtils";
import type { OutputImage, OutputMimeType, SourceImage } from "./types";

export type RenameMode = "auto" | "keep" | "custom";
export type Naming = { mode: RenameMode; suffix: string };

export const DEFAULT_NAMING: Naming = { mode: "auto", suffix: "-small" };

const IMAGE_EXTENSION = /\.(jpe?g|jfif|png|webp|gif|bmp|heic|heif|avif|tiff?)$/i;
/** Characters that Windows, macOS or Linux refuse, and marks that can disguise a file name. */
const UNSAFE = /[<>:"/\\|?*\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

const clean = (value: string) => value.normalize("NFC").replace(UNSAFE, "").replace(/\s+/g, " ");

export function baseName(originalName: string): string {
  let name = clean(originalName).trim();
  while (IMAGE_EXTENSION.test(name)) name = name.replace(IMAGE_EXTENSION, "");
  name = [...name].slice(0, 100).join("").replace(/^[. ]+|[. ]+$/g, "");
  if (!name) return "image";
  return RESERVED.test(name) ? `${name}-image` : name;
}

export function outputFilename(
  source: Pick<SourceImage, "name" | "width" | "height" | "type">,
  output: Pick<OutputImage, "type" | "width" | "height" | "shrunkToFit" | "settings">,
  naming: Naming,
): string {
  const extension = getExtension(output.type);
  return `${baseName(source.name)}${suffixFor(source, output, naming)}.${extension}`;
}

function suffixFor(
  source: Pick<SourceImage, "width" | "height">,
  output: Pick<OutputImage, "type" | "width" | "height" | "shrunkToFit" | "settings">,
  naming: Naming,
): string {
  if (naming.mode === "keep") return "";
  if (naming.mode === "custom") return clean(naming.suffix).replace(/[. ]+$/g, "").slice(0, 40);
  const resized = output.width !== source.width || output.height !== source.height;
  if (resized && !output.shrunkToFit) return "-resized";
  if (output.settings.goal === "convert") return `-${getExtension(output.type as OutputMimeType)}`;
  return "-compressed";
}

/** Adds a number to repeated names. Upper and lower case count as the same, as they do on Windows and macOS. */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    let candidate = name;
    for (let count = 2; used.has(candidate.toLowerCase()); count++) {
      candidate = `${name.slice(0, dot)}-${count}${name.slice(dot)}`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

export function zipFilename(date = new Date()): string {
  const part = (value: number) => String(value).padStart(2, "0");
  return `darma-images-${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}.zip`;
}
