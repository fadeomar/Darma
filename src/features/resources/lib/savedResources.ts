/**
 * Saved-resource resolution. Safe to import from client components.
 *
 * Discovery hides archived records, but a visitor may have saved one before it
 * was archived. Saved ids are therefore resolved against both lists, and an id
 * that matches neither is reported instead of being dropped.
 */
export type AlternativeCoverage = "same-project" | "equivalent" | "partial";

export type ArchivedAlternative = {
  label: string;
  href: string;
  external: boolean;
  coverage: AlternativeCoverage;
  note?: string;
};

export type ArchivedResourceView = {
  id: string;
  name: string;
  /** Shown as text only. The address no longer works, or is no longer safe to open. */
  originalUrl: string;
  reason: string;
  alternatives: ArchivedAlternative[];
};

export type SavedResourceResolution<T> = {
  live: T[];
  archived: ArchivedResourceView[];
  unknownIds: string[];
};

/** Returns a link target only for well-formed HTTPS addresses without embedded credentials. */
export function safeExternalHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return value;
  } catch {
    return null;
  }
}

/** Reads the stored list. Anything unexpected is ignored rather than thrown. */
export function parseSavedResourceIds(stored: string | null): string[] {
  if (!stored) return [];
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((id): id is string => typeof id === "string" && id.length > 0))];
  } catch {
    return [];
  }
}

export function resolveSavedResources<T extends { id: string }>(
  savedIds: Iterable<string>,
  liveResources: readonly T[],
  archivedResources: readonly ArchivedResourceView[],
): SavedResourceResolution<T> {
  const live = new Map(liveResources.map((resource) => [resource.id, resource]));
  const archived = new Map(archivedResources.map((resource) => [resource.id, resource]));
  const result: SavedResourceResolution<T> = { live: [], archived: [], unknownIds: [] };

  for (const id of new Set(savedIds)) {
    const liveMatch = live.get(id);
    const archivedMatch = archived.get(id);
    if (liveMatch) result.live.push(liveMatch);
    else if (archivedMatch) result.archived.push(archivedMatch);
    else result.unknownIds.push(id);
  }

  return result;
}
