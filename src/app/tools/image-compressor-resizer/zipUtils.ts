import { uniqueNames } from "./filenameUtils";

/** Loaded on first use, because most people save one picture. */
export const loadZip = () => import("jszip");

export async function buildZip(files: Array<{ name: string; blob: Blob }>): Promise<Blob> {
  const { default: JSZip } = await loadZip();
  const zip = new JSZip();
  const names = uniqueNames(files.map((file) => file.name));
  files.forEach((file, index) => zip.file(names[index], file.blob));
  // The images are already compressed, so storing them is faster and just as small.
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}

/** Keeps the readable file name, unlike the shared helper, which lower-cases it. */
export function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Releasing the file at once can stop a large download.
  window.setTimeout(() => URL.revokeObjectURL(url), 40_000);
}
