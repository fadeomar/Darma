import type { ProjectSource } from "../domain/types";
import { buildProjectCsp } from "./policy";
import { diagnosticsShim, HASH_LINK_SHIM, STORAGE_SHIM } from "./runtimeShim";

export type BuildProjectDocumentOptions = {
  /** Absolute URL of the project's files, ending in "/". */
  contentBaseUrl?: string | null;
  /**
   * Set for `srcdoc` frames, which have no URL of their own to resolve
   * relative paths against. A document served from the content URL needs none.
   */
  includeBase?: boolean;
  /** Turns on error reporting to the parent window (editor only). */
  diagnosticsChannel?: string;
  /** false renders a static thumbnail. */
  allowScripts?: boolean;
};

export function isFullDocument(html: string): boolean {
  return /<!doctype\s+html|<html[\s>]|<body[\s>]/i.test(html);
}

const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * Builds the one document used by the editor, the public page and thumbnails,
 * so what an administrator approves is what visitors get.
 *
 * The policy and shims always come first. The HTML parser then folds a full
 * document's own <html>, <head> and <body> into the page, so nothing in the
 * project (a comment, a missing head, a decoy tag) can land ahead of them.
 */
export function buildProjectDocument(source: ProjectSource, options: BuildProjectDocumentOptions = {}): string {
  const { contentBaseUrl = null, includeBase = false, diagnosticsChannel, allowScripts = true } = options;
  const usesBase = includeBase && Boolean(contentBaseUrl);

  const prefix = [
    "<!doctype html>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${escapeAttribute(buildProjectCsp(contentBaseUrl, { allowScripts }))}">`,
    usesBase ? `<base href="${escapeAttribute(contentBaseUrl ?? "")}">` : "",
    allowScripts ? `<script>${STORAGE_SHIM}</script>` : "",
    allowScripts && usesBase ? `<script>${HASH_LINK_SHIM}</script>` : "",
    allowScripts && diagnosticsChannel ? `<script>${diagnosticsShim(diagnosticsChannel)}</script>` : "",
  ].join("");

  // Stop a literal closing tag inside the code from ending its element early.
  const css = source.css.trim() ? `<style>\n${source.css.replace(/<\/(style)/gi, "<\\/$1")}\n</style>` : "";
  const js =
    allowScripts && source.js.trim()
      ? `<script${source.scriptType === "module" ? ' type="module"' : ""}>\n${source.js.replace(/<\/(script)/gi, "<\\/$1")}\n</script>`
      : "";

  if (isFullDocument(source.html)) {
    const html = source.html.replace(/^\uFEFF?\s*<!doctype[^>]*>/i, "");
    const headEnd = html.search(/<\/head\s*>/i);
    const body = headEnd >= 0 ? `${html.slice(0, headEnd)}${css}${html.slice(headEnd)}` : `${css}${html}`;
    return `${prefix}${body}\n${js}`;
  }

  return `${prefix}<meta name="viewport" content="width=device-width, initial-scale=1">${css}</head><body>\n${source.html}\n${js}</body></html>`;
}
