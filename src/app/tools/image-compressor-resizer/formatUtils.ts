import type { OutputMimeType } from "./types";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

/** Positive when the new file is smaller, negative when it is bigger. */
export function changePercent(originalBytes: number, outputBytes: number): number {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0) return 0;
  const exact = ((originalBytes - outputBytes) / originalBytes) * 100;
  const rounded = Math.round(exact);
  // Never show 100% for a file that still exists.
  return rounded === 100 && outputBytes > 0 ? 99 : rounded === 0 ? 0 : rounded;
}

/** A sentence part such as "87% smaller", "12% bigger" or "about the same size". */
export function describeChange(originalBytes: number, outputBytes: number): string {
  const percent = changePercent(originalBytes, outputBytes);
  if (percent > 0) return `${percent}% smaller`;
  if (percent < 0) return `${-percent}% bigger`;
  return "about the same size";
}

export function getExtension(type: OutputMimeType): string {
  return { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[type];
}

export function formatLabel(type: OutputMimeType): string {
  return { "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WebP" }[type];
}

/**
 * Some upload forms count 1 KB as 1,000 bytes and others as 1,024.
 * Using 1,000 gives a file that passes both.
 */
export function limitBytes(limitKB: string): number {
  return Math.floor(Number(limitKB) * 1000);
}

export function limitLabel(limitKB: string): string {
  const value = Number(limitKB);
  return value >= 1000 && value % 100 === 0 ? `${value / 1000} MB` : `${value} KB`;
}
