export const MAX_HTML_BYTES = 5 * 1024 * 1024;

const megabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

/** Returns what is wrong with a chosen file, in words the person can act on. */
export function htmlFileProblem(file: { name: string; size: number }): string | null {
  if (!/\.html?$/i.test(file.name)) return `“${file.name}” is not an HTML file. Choose a file ending in .html or .htm.`;
  if (file.size === 0) return `“${file.name}” is empty. Choose a file with some HTML in it.`;
  if (file.size > MAX_HTML_BYTES) return `“${file.name}” is ${megabytes(file.size)} MB. The limit is 5 MB.`;
  return null;
}

const DECLARED_CHARSET = /<meta[^>]{0,200}?charset\s*=\s*["']?\s*([\w-]+)/i;

/**
 * Turns the file into text. Older pages, including many in Arabic, are not UTF-8,
 * so fall back to the character set the page itself declares.
 */
export function decodeHtml(bytes: Uint8Array): string | null {
  const decode = (label: string, fatal = false) => new TextDecoder(label, { fatal }).decode(bytes);
  let text: string;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) text = decode("utf-16le");
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) text = decode("utf-16be");
  else {
    try {
      text = decode("utf-8", true);
    } catch {
      const start = new TextDecoder("windows-1252").decode(bytes.subarray(0, 2048));
      try {
        text = decode(DECLARED_CHARSET.exec(start)?.[1] ?? "windows-1252");
      } catch {
        text = decode("windows-1252");
      }
    }
  }
  return text.includes("\0") ? null : text;
}

/** True when the source brings its own doctype, html, head or body tag. */
export function isCompleteDocument(source: string) {
  let rest = source.replace(/^\uFEFF/, "").trimStart();
  while (rest.startsWith("<!--")) {
    const end = rest.indexOf("-->");
    if (end < 0) return false;
    rest = rest.slice(end + 3).trimStart();
  }
  return /^<(?:!doctype|html|head|body)[\s>]/i.test(rest);
}

export type HtmlDownload = { text: string; wrapped: boolean };

/**
 * A complete document is saved exactly as written. A fragment gets the smallest
 * page around it, so the saved file opens the same way as the preview.
 */
export function buildDownload(source: string): HtmlDownload {
  if (!isCompleteDocument(source)) {
    return {
      wrapped: true,
      text: `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>My page</title>\n</head>\n<body>\n${source}\n</body>\n</html>\n`,
    };
  }
  // Saved as UTF-8. Without this mark, a page that does not say so (or says
  // otherwise) would show Arabic and other scripts as nonsense.
  const declared = DECLARED_CHARSET.exec(source.slice(0, 2048))?.[1];
  const needsMark = /[^\x00-\x7F]/.test(source) && !/^utf-?8$/i.test(declared ?? "") && !source.startsWith("\uFEFF");
  return { wrapped: false, text: needsMark ? `\uFEFF${source}` : source };
}

export function downloadName(openedName: string | null) {
  return openedName ?? "my-page.html";
}
