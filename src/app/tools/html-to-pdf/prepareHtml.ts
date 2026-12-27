import type { DOMPurify } from "dompurify";

export type PrintOptions = { paper: "A4" | "A5" | "Letter"; landscape: boolean; margin: number };

/** Nothing in the frame may load anything, whatever gets past the cleaning. */
export const FRAME_POLICY = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'";
/** No scripts and no forms. The first lets this page start printing, the second lets the print window open. */
export const FRAME_SANDBOX = "allow-same-origin allow-modals";

const SAFE_IMAGE = /^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i;

/** Removes everything in CSS that could request a file. Escapes are undone first, because they can hide a word. */
export function cleanCss(css: string) {
  const plain = css.replace(/\/\*[\s\S]*?(\*\/|$)/g, "").replace(/\\([0-9a-f]{1,6})\s?/gi, (_, code) => { const value = parseInt(code, 16); return value > 31 && value < 0x110000 ? String.fromCodePoint(value) : ""; });
  return plain
    .replace(/@import[^;]*(;|$)/gi, "")
    .replace(/(url|src)\(\s*(["']?)([\s\S]*?)\2\s*\)/gi, (match, _name, _quote, address: string) => /^data:(image|font)\//i.test(address.trim()) ? match : "none")
    .replace(/(-webkit-)?image-set\([^)]*\)/gi, "none")
    .replace(/<\/?style/gi, "");
}

export type Prepared = { html: string; removed: { scripts: boolean; outside: number }; empty: boolean };

/** A page that is safe to show and print. It keeps text, layout and pictures stored inside the file. */
export function prepareHtml(source: string, purify: DOMPurify, { paper, landscape, margin }: PrintOptions): Prepared {
  if (!purify.isSupported) throw new Error("This browser cannot clean HTML safely.");
  const scripts = /<script\b|\son[a-z]+\s*=|javascript:/i.test(source);
  let outside = 0;
  // DOMPurify gives back a document, so nothing is read twice in two different ways.
  const page = purify.sanitize(source, {
    WHOLE_DOCUMENT: true, RETURN_DOM: true, FORCE_BODY: false,
    ADD_TAGS: ["style", "title"],
    FORBID_TAGS: ["script", "iframe", "frame", "object", "embed", "form", "base", "link", "meta", "audio", "video", "source", "track", "portal", "template", "foreignObject", "animate", "set", "use", "feImage"],
    FORBID_ATTR: ["srcset", "ping", "action", "formaction", "background", "poster", "autofocus", "target", "nonce"],
    ALLOW_DATA_ATTR: false,
  }) as HTMLElement;
  for (const item of Array.from(page.querySelectorAll("*"))) {
    for (const name of ["src", "href", "xlink:href"]) {
      const value = item.getAttribute(name);
      if (value === null) continue;
      const link = item.localName === "a" && name === "href";
      if (link ? /^(https?:|mailto:|tel:|#)/i.test(value.trim()) : value.trim().startsWith("#") || SAFE_IMAGE.test(value.trim())) continue;
      if (/^(https?:)?\/\//i.test(value.trim()) || !link) outside += 1;
      item.removeAttribute(name);
    }
    const style = item.getAttribute("style");
    if (style !== null) item.setAttribute("style", cleanCss(style));
    if (item.localName === "style") {
      if (/@import|url\(\s*["']?\s*(https?:|\/)/i.test(item.textContent ?? "")) outside += 1;
      item.textContent = cleanCss(item.textContent ?? "");
    }
  }
  const root = page.ownerDocument;
  const head = page.querySelector("head") ?? page.insertBefore(root.createElement("head"), page.firstChild);
  const body = page.querySelector("body");
  const text = (body?.textContent ?? "").trim();
  const css = root.createElement("style");
  css.textContent = `@page { size: ${paper} ${landscape ? "landscape" : "portrait"}; margin: ${Math.max(0, Math.min(50, margin))}mm; } @media print { html, body { background: #fff; } } img, svg, table { max-width: 100%; }`;
  head.append(css);
  // First in the file, so it applies to everything after it.
  const policy = `<meta http-equiv="Content-Security-Policy" content="${FRAME_POLICY}"><meta name="referrer" content="no-referrer"><meta charset="utf-8">`;
  const attributes = ["lang", "dir"].flatMap((name) => { const value = page.getAttribute(name); return value && /^[\w-]+$/.test(value) ? [` ${name}="${value}"`] : []; }).join("");
  return {
    html: `<!DOCTYPE html><html${attributes}><head>${policy}${head.innerHTML}</head>${body?.outerHTML ?? "<body></body>"}</html>`,
    removed: { scripts, outside }, empty: !text && !page.querySelector("img[src], svg"),
  };
}
