/** Finds what a project's code points at, without running or fetching any of it. */

export type ProjectReferences = {
  /** Relative paths, without query or hash. */
  local: string[];
  /** External script and stylesheet URLs, which must come from allowed hosts. */
  externalCode: string[];
  /** Plain http:// media, which browsers and the preview policy block. */
  insecure: string[];
};

const EXTERNAL = /^(?:https?:)?\/\//i;
const NON_FILE = /^(?:#|data:|blob:|mailto:|tel:|javascript:|about:)/i;

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function toLocalPath(reference: string): string | null {
  const value = reference.trim();
  if (!value || EXTERNAL.test(value) || NON_FILE.test(value) || /^[a-z][a-z\d+.-]*:/i.test(value)) return null;
  const path = decode(value.replace(/[?#].*$/, "")).replace(/^\.\//, "");
  return path || null;
}

export function getAttribute(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i"));
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
}

export function findCssReferences(css: string): string[] {
  const urls = [...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]+))\s*\)/gi)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
  const imports = [...css.matchAll(/@import\s+(?:"([^"]+)"|'([^']+)')/gi)].map((m) => m[1] ?? m[2] ?? "");
  return [...urls, ...imports];
}

export function findReferences(source: { html: string; css: string }): ProjectReferences {
  const local = new Set<string>();
  const externalCode = new Set<string>();
  const insecure = new Set<string>();

  const add = (reference: string, isCode: boolean) => {
    const path = toLocalPath(reference);
    if (path) local.add(path);
    else if (EXTERNAL.test(reference.trim())) {
      const url = reference.trim();
      if (isCode) externalCode.add(url);
      else if (/^http:/i.test(url)) insecure.add(url);
    }
  };

  const html = source.html.replace(/<!--[\s\S]*?-->/g, "");
  for (const [tag] of html.matchAll(/<(?:script|link|img|source|audio|video|track|input|image|use)\b[^>]*>/gi)) {
    const isStylesheet = /^<link/i.test(tag) && /stylesheet/i.test(getAttribute(tag, "rel") ?? "");
    const isCode = /^<script/i.test(tag) || isStylesheet;
    if (/^<link/i.test(tag) && !isStylesheet && !/icon|preload/i.test(getAttribute(tag, "rel") ?? "")) continue;
    for (const name of ["src", "href", "poster"]) {
      const value = getAttribute(tag, name);
      if (value) add(value, isCode);
    }
    for (const candidate of (getAttribute(tag, "srcset") ?? "").split(",")) {
      const value = candidate.trim().split(/\s+/)[0];
      if (value) add(value, false);
    }
  }

  const styles = [source.css, ...[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1])];
  for (const css of styles) for (const reference of findCssReferences(css)) add(reference, false);

  return { local: [...local], externalCode: [...externalCode], insecure: [...insecure] };
}
