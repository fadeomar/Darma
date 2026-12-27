import { safeFileName } from "@/features/tools/export/fileNames";

export type NamedBlob = { name: string; blob: Blob };

/** The PDF's own name, without its ending. Shortened so numbers and endings always fit. */
export function baseName(fileName: string) {
  const name = safeFileName(fileName.replace(/\.[a-z0-9]{2,4}$/i, ""), "pdf");
  return Array.from(name).slice(0, 60).join("").replace(/[.-]+$/, "") || "pdf";
}

/** Equal length, so files stay in order when sorted by name. */
export function padded(value: number, highest: number) {
  return String(value).padStart(String(highest).length, "0");
}

export async function zipFiles(files: NamedBlob[]) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  // Bytes rather than Blobs, so this also runs in tests.
  for (const { name, blob } of files) zip.file(name, blob.arrayBuffer());
  // PDF, JPG and PNG are already compressed.
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}
