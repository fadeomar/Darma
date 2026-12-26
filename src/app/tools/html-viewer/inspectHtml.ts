export type HtmlNeeds = {
  scripts: boolean;
  /** Files on other websites. */
  web: boolean;
  /** Files that sit next to the page on someone's computer, which a browser tab cannot reach. */
  local: boolean;
};

const NOTHING: HtmlNeeds = { scripts: false, web: false, local: false };
const DATA_SCRIPT = /^(?:application\/(?:ld\+)?json|importmap|speculationrules|text\/(?:template|x-))/i;

/** Finds what a page needs that the safe preview leaves out. Only used to explain gaps, never to enforce them. */
export function inspectHtml(source: string): HtmlNeeds {
  if (!source.trim()) return NOTHING;
  const page = new DOMParser().parseFromString(source, "text/html");
  const needs = { ...NOTHING };

  const address = (value: string | null | undefined) => {
    const url = value?.trim();
    if (!url || url.startsWith("#") || /^(?:data|blob|about|mailto|tel|javascript):/i.test(url)) return;
    if (/^(?:https?:)?\/\//i.test(url)) needs.web = true;
    else needs.local = true;
  };
  const css = (text: string | null) => {
    for (const match of (text ?? "").matchAll(/(?:url\(\s*|@import\s+)["']?([^"')\s;]+)/gi)) {
      if (!/^url\(/i.test(match[1])) address(match[1]);
    }
  };

  for (const script of page.querySelectorAll("script")) {
    if (DATA_SCRIPT.test(script.type)) continue;
    needs.scripts = true;
    address(script.getAttribute("src"));
  }
  for (const element of page.querySelectorAll("*")) {
    if (needs.scripts) break;
    needs.scripts = Array.from(element.attributes).some(
      ({ name, value }) => name.startsWith("on") || (name === "href" && /^\s*javascript:/i.test(value)),
    );
  }
  for (const element of page.querySelectorAll("img, source, video, audio, track, input[type=image], embed")) {
    address(element.getAttribute("src"));
    address(element.getAttribute("poster"));
    // Only the first candidate: enough to tell where the pictures live.
    if (!/^\s*data:/i.test(element.getAttribute("srcset") ?? "")) address(element.getAttribute("srcset")?.trim().split(/[\s,]/)[0]);
  }
  for (const link of page.querySelectorAll("link[rel~=stylesheet i]")) address(link.getAttribute("href"));
  for (const style of page.querySelectorAll("style")) css(style.textContent);
  for (const element of page.querySelectorAll("[style]")) css(element.getAttribute("style"));
  return needs;
}
