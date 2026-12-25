/**
 * Asset rules shared by the browser (early feedback) and the server (the
 * decision that counts). Vercel caps a function request body at 4.5 MB, which
 * is why files upload one at a time and stay below that.
 */
export const ASSET_LIMITS = {
  maxFileBytes: 3 * 1024 * 1024,
  maxTotalBytes: 12 * 1024 * 1024,
  maxFiles: 60,
  maxPathLength: 180,
} as const;

type AssetKind = { mimeType: string; matches: (bytes: Uint8Array) => boolean };

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.subarray(start, end));
const starts = (...signature: number[]) => (bytes: Uint8Array) =>
  signature.every((value, index) => bytes[index] === value);

function isText(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

const isIsoMedia = (bytes: Uint8Array) => ascii(bytes, 4, 8) === "ftyp";
const isOgg = (bytes: Uint8Array) => ascii(bytes, 0, 4) === "OggS";
const isJpeg = starts(0xff, 0xd8, 0xff);

const KINDS: Record<string, AssetKind> = {
  png: { mimeType: "image/png", matches: starts(0x89, 0x50, 0x4e, 0x47) },
  jpg: { mimeType: "image/jpeg", matches: isJpeg },
  jpeg: { mimeType: "image/jpeg", matches: isJpeg },
  gif: { mimeType: "image/gif", matches: (b) => ascii(b, 0, 4) === "GIF8" },
  webp: { mimeType: "image/webp", matches: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP" },
  avif: { mimeType: "image/avif", matches: isIsoMedia },
  ico: { mimeType: "image/x-icon", matches: starts(0, 0, 1, 0) },
  svg: { mimeType: "image/svg+xml", matches: (b) => isText(b) && /<svg[\s>]/i.test(new TextDecoder().decode(b)) },
  woff: { mimeType: "font/woff", matches: (b) => ascii(b, 0, 4) === "wOFF" },
  woff2: { mimeType: "font/woff2", matches: (b) => ascii(b, 0, 4) === "wOF2" },
  ttf: { mimeType: "font/ttf", matches: (b) => starts(0, 1, 0, 0)(b) || ascii(b, 0, 4) === "true" },
  otf: { mimeType: "font/otf", matches: (b) => ascii(b, 0, 4) === "OTTO" },
  mp3: { mimeType: "audio/mpeg", matches: (b) => ascii(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  wav: { mimeType: "audio/wav", matches: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WAVE" },
  ogg: { mimeType: "audio/ogg", matches: isOgg },
  m4a: { mimeType: "audio/mp4", matches: isIsoMedia },
  mp4: { mimeType: "video/mp4", matches: isIsoMedia },
  webm: { mimeType: "video/webm", matches: starts(0x1a, 0x45, 0xdf, 0xa3) },
  css: { mimeType: "text/css; charset=utf-8", matches: isText },
  js: { mimeType: "text/javascript; charset=utf-8", matches: isText },
  mjs: { mimeType: "text/javascript; charset=utf-8", matches: isText },
  json: { mimeType: "application/json; charset=utf-8", matches: isText },
  csv: { mimeType: "text/csv; charset=utf-8", matches: isText },
  txt: { mimeType: "text/plain; charset=utf-8", matches: isText },
};

export const ASSET_EXTENSIONS = Object.keys(KINDS);

export function getExtension(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function isSupportedAssetPath(path: string): boolean {
  return Object.hasOwn(KINDS, getExtension(path));
}

export function isImageMimeType(mimeType: string): boolean {
  return mimeType.startsWith("image/");
}

/**
 * Returns a safe project-relative path, or null when the input tries to leave
 * the project, is absolute, or contains characters that would not survive a
 * URL round trip. It rejects rather than repairs: a "fixed" path would no
 * longer match the reference in the project's code.
 */
export function normalizeAssetPath(input: string): string | null {
  const path = input.normalize("NFC").replace(/^\.\//, "");
  if (!path || path.length > ASSET_LIMITS.maxPathLength) return null;
  if (/[\u0000-\u001f\u007f\\:*?"<>|#%]/.test(path) || path.startsWith("/")) return null;
  const segments = path.split("/");
  if (segments.some((part) => !part || part === "." || part === ".." || part.startsWith(".") || part !== part.trim())) {
    return null;
  }
  // The document route owns this name.
  if (path.toLowerCase() === "index.html") return null;
  return path;
}

export type AssetCheck =
  | { ok: true; path: string; mimeType: string }
  | { ok: false; error: string };

export function checkAsset(rawPath: string, bytes: Uint8Array): AssetCheck {
  const path = normalizeAssetPath(rawPath);
  if (!path) return { ok: false, error: `"${rawPath.slice(0, 120)}" is not a safe file path.` };
  const kind = isSupportedAssetPath(path) ? KINDS[getExtension(path)] : undefined;
  if (!kind) return { ok: false, error: `"${path}" is not a supported file type.` };
  if (bytes.byteLength === 0) return { ok: false, error: `"${path}" is empty.` };
  if (bytes.byteLength > ASSET_LIMITS.maxFileBytes) {
    return { ok: false, error: `"${path}" is larger than ${formatBytes(ASSET_LIMITS.maxFileBytes)}.` };
  }
  if (!kind.matches(bytes)) {
    return { ok: false, error: `The contents of "${path}" do not match its file type.` };
  }
  return { ok: true, path, mimeType: kind.mimeType };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(/\.0$/, "")} MB`;
}

/** Encodes each segment so the path can be appended to a content base URL. */
export function encodeAssetPath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}
