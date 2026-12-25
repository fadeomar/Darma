export type CodePenReference = { author: string; url: string };

/**
 * CodePen has no public API for reading a Pen's code and blocks automated
 * requests, so a link supplies credit details only. The code arrives through
 * CodePen's own "Export .zip", or by copying it across.
 */
export function parseCodePenUrl(input: string): CodePenReference | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !/^(?:www\.)?codepen\.io$/.test(url.hostname)) return null;
  const match = url.pathname.match(/^\/([\w-]+)\/(?:pen|details|full|debug|live|pres)\/(\w+)\/?$/);
  if (!match || match[1] === "team") return null;
  return { author: match[1], url: `https://codepen.io/${match[1]}/pen/${match[2]}` };
}
