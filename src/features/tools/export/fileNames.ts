/** Keeps letters and numbers of every script, so Arabic and accented names survive. */
export function safeFileName(input: string, fallback = "download") {
  const cleaned = input
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{M}\p{N}\u200c\u200d._-]/gu, "")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);

  return cleaned || fallback;
}

export function withExtension(filename: string, extension: string) {
  const safe = safeFileName(filename);
  const normalizedExtension = extension.startsWith(".") ? extension : `.${extension}`;
  return safe.endsWith(normalizedExtension) ? safe : `${safe}${normalizedExtension}`;
}
