import JSZip from "jszip";

import { ASSET_LIMITS, formatBytes, getExtension, isSupportedAssetPath } from "../domain/assets";

export type ImportFile = { path: string; bytes: Uint8Array };
export type SkippedFile = { path: string; reason: string };
export type ImportFileSet = { files: ImportFile[]; skipped: SkippedFile[] };

/** A problem that stops the whole import. The message is written for the administrator. */
export class ImportError extends Error {
  readonly name = "ImportError";
}

export const ZIP_LIMITS = {
  maxArchiveBytes: 15 * 1024 * 1024,
  maxExtractedBytes: 25 * 1024 * 1024,
  maxEntries: 400,
} as const;

/** Read for the import itself, though never stored as project files. */
const DOCUMENT_EXTENSIONS = new Set(["html", "htm", "md"]);

export function isIgnoredPath(path: string): boolean {
  return path.split("/").some((part) => part.startsWith(".") || part === "__MACOSX" || part === "node_modules" || part === "Thumbs.db");
}

export function isReadableImportPath(path: string): boolean {
  return (
    isSupportedAssetPath(path) ||
    DOCUMENT_EXTENSIONS.has(getExtension(path)) ||
    /(?:^|\/)(?:licen[cs]e|copying)$/i.test(path)
  );
}

function isUnsafePath(path: string): boolean {
  return (
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("\0") ||
    /^[a-z]:/i.test(path) ||
    path.split("/").includes("..")
  );
}

type StreamHelper = {
  on(event: "data", callback: (chunk: Uint8Array) => void): StreamHelper;
  on(event: "error", callback: (error: Error) => void): StreamHelper;
  on(event: "end", callback: () => void): StreamHelper;
  resume(): StreamHelper;
  pause(): StreamHelper;
};

/** Stops as soon as the real output passes the limit, whatever size the archive declares. */
function extract(entry: JSZip.JSZipObject, limit: number): Promise<Uint8Array | null> {
  return new Promise((resolve, reject) => {
    const stream = (entry as unknown as { internalStream(type: "uint8array"): StreamHelper }).internalStream("uint8array");
    const chunks: Uint8Array[] = [];
    let size = 0;
    let stopped = false;
    stream
      .on("data", (chunk) => {
        if (stopped) return;
        size += chunk.byteLength;
        if (size > limit) {
          stopped = true;
          stream.pause();
          resolve(null);
          return;
        }
        chunks.push(chunk);
      })
      .on("error", reject)
      .on("end", () => {
        if (stopped) return;
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
        resolve(bytes);
      })
      .resume();
  });
}

/**
 * Reads a project archive in the browser. Nothing inside it is run, and the
 * server checks every file again when it is uploaded.
 */
export async function readZip(archive: ArrayBuffer | Uint8Array): Promise<ImportFileSet> {
  if (archive.byteLength > ZIP_LIMITS.maxArchiveBytes) {
    throw new ImportError(`This ZIP is larger than ${formatBytes(ZIP_LIMITS.maxArchiveBytes)}. Remove files the project does not need.`);
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(archive);
  } catch {
    throw new ImportError("This file could not be read as a ZIP archive. It may be damaged or password protected.");
  }

  const entries = Object.values(zip.files);
  if (entries.length > ZIP_LIMITS.maxEntries) {
    throw new ImportError(`This ZIP holds ${entries.length} items. The limit is ${ZIP_LIMITS.maxEntries}. Leave out node_modules and build tools.`);
  }

  const files: ImportFile[] = [];
  const skipped: SkippedFile[] = [];
  let total = 0;

  for (const entry of entries) {
    // JSZip tidies names as it loads, so the original is what needs checking.
    const original = entry.unsafeOriginalName ?? entry.name;
    if (isUnsafePath(original) || isUnsafePath(entry.name)) {
      throw new ImportError(`This ZIP contains an unsafe file path ("${original.slice(0, 80)}"), so nothing was imported.`);
    }
    if (entry.dir || isIgnoredPath(entry.name)) continue;
    const mode = typeof entry.unixPermissions === "number" ? entry.unixPermissions : 0;
    if ((mode & 0o170000) === 0o120000) {
      skipped.push({ path: entry.name, reason: "Links to other files are not supported." });
      continue;
    }
    if (!isReadableImportPath(entry.name)) {
      skipped.push({ path: entry.name, reason: "This file type is not supported." });
      continue;
    }

    const bytes = await extract(entry, ASSET_LIMITS.maxFileBytes);
    if (!bytes) {
      skipped.push({ path: entry.name, reason: `Larger than ${formatBytes(ASSET_LIMITS.maxFileBytes)}.` });
      total += ASSET_LIMITS.maxFileBytes;
    } else {
      files.push({ path: entry.name.normalize("NFC"), bytes });
      total += bytes.byteLength;
    }
    if (total > ZIP_LIMITS.maxExtractedBytes) {
      throw new ImportError(`This ZIP expands to more than ${formatBytes(ZIP_LIMITS.maxExtractedBytes)}, so nothing was imported.`);
    }
  }

  return { files, skipped };
}
