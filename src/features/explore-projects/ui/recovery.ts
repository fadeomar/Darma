import type { ProjectDraft } from "./projectDraft";

const PREFIX = "darma.explore.recovery.v2.";
const LEGACY_PREFIX = "darma.explore.recovery.v1.";

/** Scope for work that has never been saved. Saved projects use their id. */
export const NEW_PROJECT_SCOPE = "new";

export type RecoverySnapshot = {
  /** Where it is stored. Removing by key cannot touch another snapshot. */
  key: string;
  /** The piece of work it belongs to, or null for snapshots from before v2. */
  workId: string | null;
  draft: ProjectDraft;
  savedAt: string;
};

const keyFor = (scope: string, workId: string) => `${PREFIX}${scope}.${workId}`;

function read(key: string, workId: string | null): RecoverySnapshot | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    return value?.draft?.source && value.draft.metadata?.attribution && typeof value.savedAt === "string"
      ? { key, workId, draft: value.draft, savedAt: value.savedAt }
      : null;
  } catch {
    return null;
  }
}

/**
 * Safety copies in this browser for work that was never saved (a crash, a
 * closed tab, a failed save). Each piece of work has its own copy, so newer work never
 * replaces older work and discarding one leaves the rest. Nothing is published
 * or shared from here.
 */
export const recovery = {
  /** Newest first. */
  list(scope: string): RecoverySnapshot[] {
    try {
      const prefix = `${PREFIX}${scope}.`;
      const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index) ?? "");
      return [
        ...keys.filter((key) => key.startsWith(prefix)).map((key) => read(key, key.slice(prefix.length))),
        read(LEGACY_PREFIX + scope, null),
      ]
        .filter((snapshot) => snapshot !== null)
        .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    } catch {
      return [];
    }
  },
  /** False when the browser would not keep it, for example because storage is full. */
  write(scope: string, workId: string, draft: ProjectDraft): boolean {
    try {
      localStorage.setItem(keyFor(scope, workId), JSON.stringify({ draft, savedAt: new Date().toISOString() }));
      return true;
    } catch {
      return false;
    }
  },
  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Nothing to remove if storage is blocked.
    }
  },
  clear(scope: string, workId: string): void {
    recovery.remove(keyFor(scope, workId));
  },
};
