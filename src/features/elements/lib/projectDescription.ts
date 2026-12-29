import { load, type CheerioAPI } from "cheerio";
import type { Element } from "domhandler";

/** The formatting that project descriptions use. Anything else is dropped or unwrapped. */
const ALLOWED = new Set(["p", "br", "hr", "ul", "ol", "li", "strong", "b", "em", "i", "s", "code", "pre", "blockquote", "a", "h1", "h2", "h3", "h4", "h5", "h6"]);
/** Removed with their contents. The text inside is not meant to be read. */
const REMOVED = "script, style, template, iframe, object, embed, svg, math, noscript, textarea, title, form, input, button, select";
const BLOCKS = "p, ul, ol, pre, blockquote, hr, h1, h2, h3, h4, h5, h6";
/** The page has an h1 for the project and an h2 above the description. */
const TOP_HEADING = 3;

function safeHref(href: string | undefined) {
  if (!href) return null;
  try {
    const url = new URL(href.trim());
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function headingLevels($: CheerioAPI) {
  const levels = $("h1, h2, h3, h4, h5, h6").toArray().map((heading) => Number(heading.tagName[1]));
  return new Map([...new Set(levels)].sort().map((level, index) => [level, Math.min(6, TOP_HEADING + index)]));
}

/**
 * Turns a stored description into HTML that is safe to print on the page.
 *
 * Descriptions come from the catalog and from the admin editor. They are cleaned
 * here, on the server, so the text is in the page before any script runs.
 */
export function renderProjectDescription(description: string | null | undefined): string {
  if (!description?.trim()) return "";
  const $ = load(description, null, false);
  $(REMOVED).remove();

  const levels = headingLevels($);
  for (const node of $("*").toArray() as Element[]) {
    const element = $(node);
    const tag = node.tagName;
    const href = tag === "a" ? safeHref(node.attribs.href) : null;
    node.attribs = href ? { href, target: "_blank", rel: "noopener noreferrer nofollow" } : {};
    if (!ALLOWED.has(tag) || (tag === "a" && !href)) element.replaceWith(element.contents());
    else if (/^h[1-6]$/.test(tag)) node.tagName = `h${levels.get(Number(tag[1]))}`;
  }

  $.root().contents().filter((_, node) => node.type === "comment").remove();
  if (!$(BLOCKS).length) return `<p>${$.html().trim()}</p>`;
  return $.html().trim();
}
