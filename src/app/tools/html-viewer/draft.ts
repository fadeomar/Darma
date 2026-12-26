/**
 * Keeps the source in this tab's session storage, so a reload (for example after a
 * script freezes the page) does not lose it. The browser removes it with the tab.
 */
const KEY = "darma:html-viewer:draft";

export type Draft = { source: string; fileName: string | null };

export function readDraft(): Draft | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (typeof value?.source !== "string" || !value.source.trim()) return null;
    return { source: value.source, fileName: typeof value.fileName === "string" ? value.fileName : null };
  } catch {
    return null;
  }
}

export function saveDraft(draft: Draft) {
  try {
    // Removed first: if the new text is too large to store, an old copy must not come back.
    sessionStorage.removeItem(KEY);
    if (draft.source.trim()) sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Storage is full or blocked. The tool works without it.
  }
}
