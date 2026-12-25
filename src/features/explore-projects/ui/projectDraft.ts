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
