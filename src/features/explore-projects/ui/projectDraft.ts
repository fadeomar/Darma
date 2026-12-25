import type { ProjectCreateInput } from "../domain/schemas";
import { EMPTY_METADATA, EMPTY_SOURCE, type ManagedProjectDetail } from "../domain/types";

/** What the editor holds. It has the same shape as the save request. */
export type ProjectDraft = ProjectCreateInput;

export const EMPTY_DRAFT: ProjectDraft = {
  title: "",
  slug: "",
  metadata: EMPTY_METADATA,
  source: EMPTY_SOURCE,
};

export function toDraft(project: ManagedProjectDetail): ProjectDraft {
  return { title: project.title, slug: project.slug, metadata: project.metadata, source: project.source };
}

/** Compares by value, ignoring key order (Postgres does not keep it). */
export function serializeDraft(draft: ProjectDraft): string {
  return JSON.stringify(draft, (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );
}

const RECOVERY_PREFIX = "darma.explore.recovery.v1.";
export const NEW_PROJECT_KEY = "new";

export type RecoveredDraft = { draft: ProjectDraft; savedAt: string };

/**
 * A safety copy in this browser for work that was never saved (a crash, a
 * closed tab). The database is the only real copy: nothing is published or
 * shared from here, and saving clears it.
 */
export const recovery = {
  read(key: string): RecoveredDraft | null {
    try {
      const value = JSON.parse(localStorage.getItem(RECOVERY_PREFIX + key) ?? "null");
      return value?.draft?.source && value.draft.metadata?.attribution && typeof value.savedAt === "string" ? value : null;
    } catch {
      return null;
    }
  },
  write(key: string, draft: ProjectDraft): void {
    try {
      localStorage.setItem(RECOVERY_PREFIX + key, JSON.stringify({ draft, savedAt: new Date().toISOString() }));
    } catch {
      // Storage is full or blocked. Losing the safety copy must not interrupt editing.
    }
  },
  clear(key: string): void {
    try {
      localStorage.removeItem(RECOVERY_PREFIX + key);
    } catch {
      // Nothing to clear if storage is blocked.
    }
  },
};
