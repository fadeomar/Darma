export function resolveMiniPaintAppUrl(value: string | undefined, development: boolean): string | null {
  const configured = value?.trim() || (development ? "http://127.0.0.1:4174/index.html" : "");
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.protocol !== "https:" && !(development && url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function isSeparateEditorOrigin(appUrl: string, hostOrigin: string): boolean {
  try {
    return new URL(appUrl).origin !== new URL(hostOrigin).origin;
  } catch {
    return false;
  }
}
