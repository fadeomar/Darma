import { safeFileName } from "./fileNames";

/** Browsers read the file after the click. Releasing it at once can stop a large download. */
const RELEASE_AFTER = 40_000;

export function downloadBlobFile({ blob, filename }: { blob: Blob; filename: string }): void {
  if (typeof window === "undefined") return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeFileName(filename);
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), RELEASE_AFTER);
}
