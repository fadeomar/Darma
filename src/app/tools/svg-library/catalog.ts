/** One line of catalog/index.json: what the gallery needs to list, search and filter. */
export type SvgIndexEntry = {
  id: string;
  title: string;
  category: string;
  collection: string;
  author: string;
  license: string;
  variant?: "outline" | "filled";
  style: string;
  tags?: string[];
  aliases?: string[];
  /** Other searchable words: techniques, description and learning topic. */
  extra?: string;
  assetPath: string;
  /** Only when it differs from assetPath. */
  stillPath?: string;
  animated?: boolean;
  /** Drawn only in black or the current text colour. */
  mono?: boolean;
  batch?: number;
};

/** The full record in catalog/<collection>.json, loaded when an item is opened. */
export type SvgDetails = {
  id: string;
  authorUrl?: string;
  licensePath: string;
  /** The credit line that CC BY licences ask for. */
  attribution?: string;
  sourceUrl: string;
  techniques: string[];
  bytes: number;
  adaptation: string;
  homepage: string;
  description?: string;
  learningTopic?: string;
  specPath?: string;
  specSourceUrl?: string;
};

export type SvgIndex = {
  total: number;
  latestBatch: number;
  collections: Record<string, string>;
  entries: SvgIndexEntry[];
};

type Option = { value: string; label: string; count: number };
export type SvgFacets = Record<"categories" | "collections" | "variants" | "styles" | "licenses", Option[]>;

export type SvgFilters = {
  query: string;
  category: string;
  collection: string;
  variant: string;
  style: string;
  license: string;
  newOnly: boolean;
  motionOnly: boolean;
  favoritesOnly: boolean;
  sort: string;
};

export const NO_FILTERS: SvgFilters = {
  query: "", category: "all", collection: "all", variant: "all", style: "all", license: "all",
  newOnly: false, motionOnly: false, favoritesOnly: false, sort: "featured",
};

export const PAGE_SIZE = 24;

/** "ISC + MIT" counts as both, and the two spellings of CC BY 4.0 count as one. */
export function licensesOf(license: string) {
  return license.split(" + ").map((name) => (name === "CC-BY-4.0" ? "CC BY 4.0" : name));
}

export function buildFacets(index: SvgIndex): SvgFacets {
  const tally = (valuesOf: (entry: SvgIndexEntry) => (string | undefined)[], labelOf = (value: string) => value) => {
    const counts = new Map<string, number>();
    for (const entry of index.entries) for (const value of valuesOf(entry)) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts].map(([value, count]) => ({ value, label: labelOf(value), count })).sort((a, b) => a.label.localeCompare(b.label, "en"));
  };
  const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
  return {
    categories: tally((entry) => [entry.category]),
    collections: tally((entry) => [entry.collection], (id) => index.collections[id]),
    variants: tally((entry) => [entry.variant], capital),
    styles: tally((entry) => [entry.style], capital),
    licenses: tally((entry) => licensesOf(entry.license)),
  };
}

type SearchText = { all: string; title: Set<string>; aliases: Set<string>; tags: Set<string> };
const searchTexts = new WeakMap<SvgIndexEntry, SearchText>();
const split = (text: string) => new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u));
function searchText(entry: SvgIndexEntry) {
  let text = searchTexts.get(entry);
  if (!text) {
    const tags = (entry.tags ?? []).join(" ");
    const aliases = (entry.aliases ?? []).join(" ");
    text = {
      all: [entry.title, entry.category, entry.author, entry.license, entry.collection, entry.variant ?? "", entry.style, tags, aliases, entry.extra ?? ""].join(" ").toLowerCase(),
      title: split(entry.title), aliases: split(aliases), tags: split(tags),
    };
    searchTexts.set(entry, text);
  }
  return text;
}
/** Whole words in the title come first, so "car" shows cars before credit cards. */
function relevance(entry: SvgIndexEntry, terms: string[]) {
  const { title, aliases, tags } = searchText(entry);
  return terms.reduce((score, term) => score + (title.has(term) ? 8 : aliases.has(term) ? 4 : tags.has(term) ? 2 : 0), 0);
}

export function filterEntries(entries: SvgIndexEntry[], filters: Partial<SvgFilters> = {}, favorites: string[] = [], latestBatch = Infinity) {
  const { query, category, collection, variant, style, license, newOnly, motionOnly, favoritesOnly, sort } = { ...NO_FILTERS, ...filters };
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const saved = new Set(favorites);
  const filtered = entries.filter((entry) => {
    if (collection !== "all" && entry.collection !== collection) return false;
    if (category !== "all" && entry.category !== category) return false;
    if (variant !== "all" && entry.variant !== variant) return false;
    if (style !== "all" && entry.style !== style) return false;
    if (license !== "all" && !licensesOf(entry.license).includes(license)) return false;
    if (newOnly && (entry.batch ?? 1) !== latestBatch) return false;
    if (motionOnly && !entry.animated) return false;
    if (favoritesOnly && !saved.has(entry.id)) return false;
    if (!terms.length) return true;
    const { all } = searchText(entry);
    return terms.every((term) => all.includes(term));
  });
  if (sort === "title") return filtered.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "newest") return filtered.sort((a, b) => (b.batch ?? 1) - (a.batch ?? 1));
  const mixed = mixCollections(filtered);
  if (!terms.length) return mixed;
  const scores = new Map(mixed.map((entry) => [entry, relevance(entry, terms)]));
  return mixed.sort((a, b) => scores.get(b)! - scores.get(a)!);
}

/** Round-robin across collections, so no single collection dominates the first page. */
function mixCollections(entries: SvgIndexEntry[]) {
  const groups = new Map<string, SvgIndexEntry[]>();
  for (const item of entries) {
    const group = groups.get(item.collection) ?? [];
    group.push(item);
    groups.set(item.collection, group);
  }
  const result: SvgIndexEntry[] = [];
  const queues = [...groups.values()];
  for (let i = 0; result.length < entries.length; i++) {
    for (const queue of queues) if (queue[i]) result.push(queue[i]);
  }
  return result;
}

export function previewPath(entry: SvgIndexEntry, motion: boolean) {
  return motion && entry.animated ? entry.assetPath : entry.stillPath ?? entry.assetPath;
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
