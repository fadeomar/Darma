export type SvgEntry = {
  id: string;
  title: string;
  category: string;
  collection: string;
  author: string;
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
};

export const PAGE_SIZE = 24;

export function filterEntries(entries: SvgEntry[], query: string, category: string, motionOnly: boolean, favoritesOnly: boolean, favorites: string[]) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const saved = new Set(favorites);
  return entries.filter((entry) => {
    if (category !== "all" && entry.category !== category) return false;
    if (motionOnly && !entry.animated) return false;
    if (favoritesOnly && !saved.has(entry.id)) return false;
    const text = [entry.title, entry.category, entry.author, entry.license, ...entry.techniques].join(" ").toLowerCase();
    return terms.every((term) => text.includes(term));
  });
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
