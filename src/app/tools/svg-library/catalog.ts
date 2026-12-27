export type SvgEntry = {
  id: string;
  title: string;
  category: string;
  collection: string;
  collectionName?: string;
  author: string;
  authorUrl?: string;
  license: string;
  licensePath: string;
  sourceUrl: string;
  sourceBlobSha: string;
  assetSha256: string;
  assetPath: string;
  stillPath: string;
  animated: boolean;
  techniques: string[];
  bytes: number;
  adaptation: string;
  homepage: string;
  tags?: string[];
  batch?: number;
  description?: string;
  learningTopic?: string;
  specPath?: string;
  specSha256?: string;
  specSourceUrl?: string;
  specSourceBlobSha?: string;
};

export const PAGE_SIZE = 24;

export function filterEntries(entries: SvgEntry[], query: string, category: string, motionOnly: boolean, favoritesOnly: boolean, favorites: string[], collection = "all", newOnly = false, sort = "featured") {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const saved = new Set(favorites);
  const latestBatch = entries.reduce((latest, entry) => Math.max(latest, entry.batch ?? 1), 1);
  const filtered = entries.filter((entry) => {
    if (collection !== "all" && entry.collection !== collection) return false;
    if (newOnly && (entry.batch ?? 1) !== latestBatch) return false;
    if (category !== "all" && entry.category !== category) return false;
    if (motionOnly && !entry.animated) return false;
    if (favoritesOnly && !saved.has(entry.id)) return false;
    const text = [entry.title, entry.category, entry.author, entry.license, entry.collection, entry.description ?? "", entry.learningTopic ?? "", ...(entry.tags ?? []), ...entry.techniques].join(" ").toLowerCase();
    return terms.every((term) => text.includes(term));
  });
  if (sort === "title") return filtered.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "newest") return filtered.sort((a, b) => (b.batch ?? 1) - (a.batch ?? 1));
  // Round-robin across collections, so no single collection dominates the first page.
  const groups = new Map<string, SvgEntry[]>();
  for (const item of filtered) {
    const group = groups.get(item.collection) ?? [];
    group.push(item);
    groups.set(item.collection, group);
  }
  const result: SvgEntry[] = [];
  const queues = [...groups.values()];
  for (let i = 0; result.length < filtered.length; i++) {
    for (const queue of queues) if (queue[i]) result.push(queue[i]);
  }
  return result;
}

export function previewPath(entry: SvgEntry, motion: boolean) {
  return motion && entry.animated ? entry.assetPath : entry.stillPath;
}

export function parseFavorites(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? [...new Set(parsed.filter((id): id is string => typeof id === "string"))] : [];
  } catch {
    return [];
  }
}

// Only explicit hex paint values are editable; never rewrite paths, IDs, URLs or CSS.
const PAINT = /((?:^|\s)(?:fill|stroke|stop-color)\s*=\s*)(["'])(#[0-9a-f]{6}|#[0-9a-f]{3})\2/gi;
export function editableColors(code: string): string[] {
  return [...new Set([...code.matchAll(PAINT)].map((m) => m[3].toLowerCase()))].slice(0, 8);
}
export function recolorSvg(code: string, changes: Record<string, string>) {
  return code.replace(PAINT, (original, prefix: string, quote: string, color: string) => {
    const replacement = changes[color.toLowerCase()];
    return replacement && /^#[0-9a-f]{6}$/i.test(replacement) ? prefix + quote + replacement + quote : original;
  });
}
export function fullHex(color: string) {
  return color.length === 4 ? "#" + [...color.slice(1)].map((c) => c + c).join("") : color;
}
